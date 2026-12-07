// Le quiz du jour, côté base (07/12/2026, logique pure dans quiz-pur.ts).
// Les cartes viennent des captures du membre (Message type « image ») ; la
// progression vit dans "QuizCarte" et "QuizProfil"
// (prisma/migrations-manual/20261207150000_quiz.sql), lues et écrites en SQL
// brut. Tables absentes : le quiz se joue quand même, sans rien retenir.
// Tout est borné au userId de la session.
import { prisma } from '@/lib/db'
import { jourParis } from '@/lib/journal-du-jour-pur'
import {
  PROFIL_VIDE, aleaGraine, apresReponse, composerSession, extraireCandidats, instantDuJour, medaillesFranchies, profilApres,
  type CandidatQuiz, type CarteQuiz, type Medaille, type ProfilQuiz, type QuestionQuiz, type TypeQuestion,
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

/** Les captures du membre qui peuvent faire une carte. */
export async function lireCandidats(userId: string): Promise<{ candidats: CandidatQuiz[]; tousTags: string[] }> {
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
    messages: n.messages.map(m => ({
      id: m.id, type: m.type, content: m.content, order: m.order, extensionMessageId: m.extensionMessageId,
      tags: m.tags.map(t => t.tag.name),
    })),
  }, parRef))
  return { candidats, tousTags: tags.map(t => t.name) }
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
  /** Le nombre de captures qui peuvent faire une carte. */
  captures: number
}

/** La session du jour. Tirage stable dans la journée (graine = membre + jour). */
export async function preparerSession(userId: string, maintenant: Date = new Date()): Promise<SessionQuiz> {
  const jour = jourParis(maintenant)!
  const [{ candidats, tousTags }, cartes, profil] = await Promise.all([lireCandidats(userId), lireCartes(userId), lireProfil(userId)])
  const questions = composerSession({ candidats, cartes: cartes ?? [], tousTags, jour, alea: aleaGraine(`${userId}:${jour}`) })
  return { jour, questions, profil: profil ?? { ...PROFIL_VIDE }, enregistre: cartes !== null && profil !== null, captures: candidats.length }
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
 * et sa série. La capture doit être au membre. Null si elle ne l'est pas.
 */
export async function enregistrerReponse(userId: string, messageId: string, type: TypeQuestion, su: boolean, maintenant: Date = new Date()): Promise<ResultatReponse | null> {
  const jour = jourParis(maintenant)!
  const a = await prisma.message.findFirst({ where: { id: messageId, type: 'image', note: { userId, deletedAt: null } }, select: { id: true } })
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
