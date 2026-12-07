// Le quiz du jour, côté base (07/12/2026, logique pure dans quiz-pur.ts).
// Les cartes viennent des captures du membre (Message type « image ») ; la
// progression vit dans "QuizCarte" et "QuizProfil"
// (prisma/migrations-manual/20261207150000_quiz.sql), lues et écrites en SQL
// brut. Tables absentes : le quiz se joue quand même, sans rien retenir.
// Tout est borné au userId de la session.
// Lot B (07/12/2026) : aussi les blocs de texte de ses notes de cours (leçon de
// l'Académie, épisode d'une formation hors Académie, import Notion, devoir) et
// ses blocs tagués d'un concept, stockés en cartes « phrase » sur le Message
// du bloc (aucune migration).
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { libelleCours, lireCours } from '@/lib/cours-pur'
import { SOURCE_BACKTEST, SOURCE_DEVOIR, SOURCE_ETUDE, SOURCE_REJEU, jourParis } from '@/lib/journal-du-jour-pur'
import {
  PROFIL_VIDE, aleaGraine, apresReponse, composerSession, extraireCandidats, extraireCartesCours, instantDuJour, medaillesFranchies, profilApres,
  type CandidatQuiz, type CarteQuiz, type FiltreQuiz, type Medaille, type MessageQuiz, type ProfilQuiz, type QuestionQuiz, type TypeQuestion,
} from '@/lib/quiz-pur'

const tableAbsente = (err: unknown) => /QuizCarte|QuizProfil|does not exist|42P01/.test(String(err))

// Les tables sont-elles là ? Demandé à la base (to_regclass) plutôt que de
// laisser une requête échouer : Prisma journalise chaque échec, et l'accueil
// passerait par là à chaque visite. Présentes : retenu pour toujours ;
// absentes : redemandé au plus une fois par minute.
let presentes = false
let absentesDepuis = 0
async function tablesPresentes(): Promise<boolean> {
  if (presentes) return true
  if (absentesDepuis && Date.now() - absentesDepuis < 60_000) return false
  try {
    const [r] = await prisma.$queryRaw<{ c: boolean; p: boolean }[]>`
      select to_regclass('public."QuizCarte"') is not null as c, to_regclass('public."QuizProfil"') is not null as p`
    presentes = !!(r?.c && r?.p)
  } catch (err) {
    console.error('[quiz] présence des tables', err)
    presentes = false
  }
  absentesDepuis = presentes ? 0 : Date.now()
  return presentes
}

/** Les captures du membre qui peuvent faire une carte, puis ses blocs de notes de cours (lot B). */
export async function lireCandidats(userId: string): Promise<{ candidats: CandidatQuiz[]; tousTags: string[] }> {
  // Les notes de cours se lisent en même temps que les captures (pas d'attente en plus) ;
  // une erreur de leur côté laisse le quiz des captures intact.
  const coursEnCours = lireCandidatsCours(userId).catch(err => {
    console.error('[quiz] cartes de cours', err)
    return () => [] as CandidatQuiz[]
  })
  const [notes, jugements, tags] = await Promise.all([
    prisma.note.findMany({
      where: { userId, deletedAt: null, messages: { some: { type: 'image' } } },
      select: {
        id: true, title: true, createdAt: true, firstSyncAt: true,
        messages: {
          select: { id: true, type: true, content: true, order: true, extensionMessageId: true, tags: { select: { tag: { select: { name: true } } } } },
          orderBy: { order: 'asc' },
        },
      },
    }),
    prisma.annotation.findMany({ where: { userId, messageRef: { not: null } }, select: { messageRef: true, phrase: true } }),
    prisma.tag.findMany({ where: { userId }, select: { name: true } }),
  ])
  const parRef = new Map<string, string>()
  for (const a of jugements) if (a.messageRef && a.phrase?.trim()) parRef.set(a.messageRef, a.phrase.trim())
  const candidats = notes.flatMap(n => extraireCandidats({
    id: n.id,
    title: n.title,
    jour: jourParis(n.createdAt ?? n.firstSyncAt),
    messages: n.messages.map(versMessageQuiz),
  }, parRef))
  // Le bloc d'où vient la phrase d'une capture ne refait pas une carte de cours.
  const exclus = new Set(candidats.map(c => c.sourceId).filter((x): x is string => !!x))
  const cours = (await coursEnCours)(exclus)
  return { candidats: [...candidats, ...cours], tousTags: tags.map(t => t.name) }
}

const SELECT_MESSAGE = {
  id: true, type: true, content: true, order: true, extensionMessageId: true, tags: { select: { tag: { select: { name: true } } } },
} as const
type LigneMessage = { id: string; type: string; content: string; order: number; extensionMessageId: string | null; tags: { tag: { name: string } }[] }
const versMessageQuiz = (m: LigneMessage): MessageQuiz => ({
  id: m.id, type: m.type, content: m.content, order: m.order, extensionMessageId: m.extensionMessageId,
  tags: m.tags.map(t => t.tag.name),
})

/** Les séries d'étude (étude de prix, backtest, rejeu) : leurs textes sont des phrases de capture, pas des notes de cours. */
const SOURCES_HORS_COURS = [SOURCE_ETUDE, SOURCE_BACKTEST, SOURCE_REJEU]

/** Les dossiers des formations hors Académie du membre (et leurs sous-dossiers), avec leur titre. */
async function dossiersDesFormations(userId: string): Promise<Map<string, string>> {
  const dossiers = new Map<string, string>()
  try {
    const rows = await prisma.$queryRaw<{ folderId: string; titre: string }[]>`
      select "folderId", "titre" from public."CoursLibre"
      where "userId" = ${userId} and "deletedAt" is null and "folderId" is not null`
    for (const r of rows) dossiers.set(r.folderId, r.titre)
    if (dossiers.size > 0) {
      const enfants = await prisma.folder.findMany({ where: { userId, parentId: { in: [...dossiers.keys()] } }, select: { id: true, parentId: true } })
      for (const f of enfants) if (f.parentId && !dossiers.has(f.id)) dossiers.set(f.id, dossiers.get(f.parentId)!)
    }
  } catch (err) {
    if (!/CoursLibre|does not exist|42P01/.test(String(err))) console.error('[quiz] formations libres', err)
  }
  return dossiers
}

/**
 * Les cartes de cours : ses notes de leçon ou d'épisode (Note.cours lisible, ou
 * note rangée dans le dossier d'une formation hors Académie), ses devoirs, et
 * ses blocs tagués d'un concept ailleurs. Rend l'extraction à faire une fois
 * connus les blocs déjà portés par une capture (exclus).
 */
async function lireCandidatsCours(userId: string): Promise<(exclus: ReadonlySet<string>) => CandidatQuiz[]> {
  const dossiers = await dossiersDesFormations(userId)
  const ou: Prisma.NoteWhereInput[] = [{ cours: { not: Prisma.DbNull } }, { source: SOURCE_DEVOIR }]
  if (dossiers.size > 0) ou.push({ folderId: { in: [...dossiers.keys()] } })
  // source null (Carnet) compte : un NOT IN tout seul l'écarterait.
  const horsSeries: Prisma.NoteWhereInput = { OR: [{ source: null }, { source: { notIn: SOURCES_HORS_COURS } }] }
  const [notes, tagues] = await Promise.all([
    prisma.note.findMany({
      where: { userId, deletedAt: null, AND: [{ OR: ou }, horsSeries], messages: { some: { type: 'text' } } },
      select: {
        id: true, title: true, source: true, cours: true, folderId: true, createdAt: true, firstSyncAt: true,
        messages: { where: { type: 'text' }, select: SELECT_MESSAGE },
      },
    }),
    prisma.message.findMany({
      where: { type: 'text', tags: { some: {} }, note: { userId, deletedAt: null, ...horsSeries } },
      select: { ...SELECT_MESSAGE, note: { select: { id: true, title: true, createdAt: true, firstSyncAt: true } } },
    }),
  ])
  return exclus => extraireCours(notes, tagues, dossiers, exclus)
}

type NoteCours = { id: string; title: string; source: string | null; cours: Prisma.JsonValue; folderId: string | null; createdAt: Date | null; firstSyncAt: Date; messages: LigneMessage[] }
type BlocTague = LigneMessage & { note: { id: string; title: string; createdAt: Date | null; firstSyncAt: Date } }

function extraireCours(notes: NoteCours[], tagues: BlocTague[], dossiers: Map<string, string>, exclus: ReadonlySet<string>): CandidatQuiz[] {
  const sortie: CandidatQuiz[] = []
  const vus = new Set<string>()
  for (const n of notes) {
    const c = lireCours(n.cours)
    const contexte = n.source === SOURCE_DEVOIR
      ? `Devoir · ${n.title}`
      : c ? libelleCours(c)
      : n.folderId && dossiers.has(n.folderId) ? `${dossiers.get(n.folderId)} · ${n.title}`
      : null
    if (!contexte) continue
    for (const k of extraireCartesCours(
      { id: n.id, title: n.title, jour: jourParis(n.createdAt ?? n.firstSyncAt), messages: n.messages.map(versMessageQuiz) },
      { contexte, exclus },
    )) { vus.add(k.messageId); sortie.push(k) }
  }
  // Ses notes de concept : un bloc tagué, hors des notes de cours déjà lues.
  for (const m of tagues) {
    if (vus.has(m.id)) continue
    const message = versMessageQuiz(m)
    for (const k of extraireCartesCours(
      { id: m.note.id, title: m.note.title, jour: jourParis(m.note.createdAt ?? m.note.firstSyncAt), messages: [message] },
      { contexte: `Concept · ${message.tags.join(', ')}`, exclus, seulementTagues: true },
    )) { vus.add(k.messageId); sortie.push(k) }
  }
  return sortie
}

type LigneCarte = { messageId: string; type: string; boite: number; prochaineAt: Date; vues: number; reussites: number; createdAt: Date }
type LigneProfil = { points: number; serie: number; meilleureSerie: number; dernierJour: string | null; sues: number; vues: number }

/** Les cartes du membre, null si la table n'existe pas encore. */
async function lireCartes(userId: string): Promise<CarteQuiz[] | null> {
  if (!(await tablesPresentes())) return null
  try {
    const rows = await prisma.$queryRaw<LigneCarte[]>`
      select "messageId", "type", "boite", "prochaineAt", "vues", "reussites", "createdAt"
      from public."QuizCarte" where "userId" = ${userId}`
    return rows.map(r => ({
      messageId: r.messageId, type: r.type as TypeQuestion, boite: Number(r.boite),
      prochaineAt: new Date(r.prochaineAt).toISOString(), vues: Number(r.vues), reussites: Number(r.reussites),
      createdAt: new Date(r.createdAt).toISOString(),
    }))
  } catch (err) {
    if (!tableAbsente(err)) console.error('[quiz] lecture des cartes', err)
    return null
  }
}

async function lireProfil(userId: string): Promise<ProfilQuiz | null> {
  if (!(await tablesPresentes())) return null
  try {
    const rows = await prisma.$queryRaw<LigneProfil[]>`
      select "points", "serie", "meilleureSerie", "dernierJour", "sues", "vues"
      from public."QuizProfil" where "userId" = ${userId}`
    const r = rows[0]
    if (!r) return { ...PROFIL_VIDE }
    return {
      points: Number(r.points), serie: Number(r.serie), meilleureSerie: Number(r.meilleureSerie),
      dernierJour: r.dernierJour, sues: Number(r.sues), vues: Number(r.vues),
    }
  } catch (err) {
    if (!tableAbsente(err)) console.error('[quiz] lecture du profil', err)
    return null
  }
}

export interface SessionQuiz {
  jour: string
  questions: QuestionQuiz[]
  profil: ProfilQuiz
  /** false tant que la migration n'est pas appliquée : rien ne sera retenu. */
  enregistre: boolean
  /** Le nombre de captures et de blocs de cours qui peuvent faire une carte. */
  captures: number
  /** Dont blocs de notes de cours (lot B). */
  cours: number
  filtre: FiltreQuiz
}

/** La session du jour. Tirage stable dans la journée (graine = membre + jour). */
export async function preparerSession(userId: string, maintenant: Date = new Date(), filtre: FiltreQuiz = 'tout'): Promise<SessionQuiz> {
  const jour = jourParis(maintenant)!
  const [{ candidats, tousTags }, cartes, profil] = await Promise.all([lireCandidats(userId), lireCartes(userId), lireProfil(userId)])
  const questions = composerSession({ candidats, cartes: cartes ?? [], tousTags, jour, alea: aleaGraine(`${userId}:${jour}`), filtre })
  const cours = candidats.filter(c => c.genre === 'cours').length
  return { jour, questions, profil: profil ?? { ...PROFIL_VIDE }, enregistre: cartes !== null && profil !== null, captures: candidats.length, cours, filtre }
}

/** Le nombre de cartes du quiz du jour, pour l'accueil. 0 en cas d'erreur, jamais d'exception. */
export async function compterQuizDuJour(userId: string): Promise<number> {
  try {
    return (await preparerSession(userId)).questions.length
  } catch (err) {
    console.error('[quiz] compte du jour', err)
    return 0
  }
}

export interface ResultatReponse {
  enregistre: boolean
  profil: ProfilQuiz
  boite: number
  prochainJour: string
  medailles: Medaille[]
}

/**
 * Retient une réponse : la carte change de boîte, le profil prend ses points
 * et sa série. La capture (ou le bloc de texte d'une carte de cours, question
 * « phrase » seulement) doit être au membre. Null si elle ne l'est pas.
 */
export async function enregistrerReponse(userId: string, messageId: string, type: TypeQuestion, su: boolean, maintenant: Date = new Date()): Promise<ResultatReponse | null> {
  const jour = jourParis(maintenant)!
  const types = type === 'phrase' ? ['image', 'text'] : ['image']
  const a = await prisma.message.findFirst({ where: { id: messageId, type: { in: types }, note: { userId, deletedAt: null } }, select: { id: true } })
  if (!a) return null

  const [cartes, profil] = await Promise.all([lireCartes(userId), lireProfil(userId)])
  const avant = profil ?? { ...PROFIL_VIDE }
  const carte = cartes?.find(c => c.messageId === messageId && c.type === type)
  const { boite, prochainJour } = apresReponse(carte?.boite ?? 0, su, jour)
  const apres = profilApres(avant, su, jour)
  const sortie = { profil: apres, boite, prochainJour, medailles: medaillesFranchies(avant.sues, apres.sues) }
  if (cartes === null || profil === null) return { enregistre: false, ...sortie }

  const prochaineAt = instantDuJour(prochainJour)
  const reussite = su ? 1 : 0
  try {
    await prisma.$transaction([
      prisma.$executeRaw`
        insert into public."QuizCarte" ("userId", "messageId", "type", "boite", "prochaineAt", "vues", "reussites")
        values (${userId}, ${messageId}, ${type}, ${boite}, ${prochaineAt}, 1, ${reussite})
        on conflict ("userId", "messageId", "type") do update set
          "boite" = excluded."boite", "prochaineAt" = excluded."prochaineAt",
          "vues" = "QuizCarte"."vues" + 1, "reussites" = "QuizCarte"."reussites" + ${reussite},
          "updatedAt" = now()`,
      prisma.$executeRaw`
        insert into public."QuizProfil" ("userId", "points", "serie", "meilleureSerie", "dernierJour", "sues", "vues")
        values (${userId}, ${apres.points}, ${apres.serie}, ${apres.meilleureSerie}, ${apres.dernierJour}, ${apres.sues}, ${apres.vues})
        on conflict ("userId") do update set
          "points" = excluded."points", "serie" = excluded."serie", "meilleureSerie" = excluded."meilleureSerie",
          "dernierJour" = excluded."dernierJour", "sues" = excluded."sues", "vues" = excluded."vues",
          "updatedAt" = now()`,
    ])
  } catch (err) {
    if (!tableAbsente(err)) throw err
    return { enregistre: false, ...sortie }
  }
  return { enregistre: true, ...sortie }
}
