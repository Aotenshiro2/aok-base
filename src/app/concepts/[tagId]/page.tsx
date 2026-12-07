import { createClient } from '@/lib/supabase/server'
import { leconsDuConcept } from '@/lib/cours-liens'
import { termesDuConcept } from '@/lib/glossaire'
import { redirect, notFound } from 'next/navigation'
import { prisma } from '@/lib/db'
import CanvasShell from '@/components/CanvasShell'
import ConceptStudy, { type DonneesConcept } from '@/components/ConceptStudy'
import { parseBlockContent } from '@/lib/utils'
import { compterLettres, frictionCollective, frictionsDuMembre, type FrictionCollective } from '@/lib/concepts/friction-pur'
import { LONGUEUR_MIN_TEXTE, suggererNotes } from '@/lib/concepts/suggestions-pur'
import { KIND_SYNTHESE, trierSyntheses } from '@/lib/concepts/synthese-pur'
import { tradesDuConcept } from '@/lib/trade-concept-pur'
import { liensDuConcept } from '@/lib/trade-concept-serveur'
import { lireSens } from '@/lib/sens-sigles-serveur'
import { capturesDesSeries, seriesDuConcept } from '@/lib/backtest-serveur'
import { SOURCE_BACKTEST } from '@/lib/backtest-pur'

// Toujours frais : un tag posé il y a dix secondes doit apparaître ici.
export const dynamic = 'force-dynamic'

/** Formaté côté serveur : même chaîne rendue au serveur et au client, donc pas
 *  d'écart d'hydratation selon la locale du navigateur. */
function jour(d: Date | null): string | null {
  if (!d) return null
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}

// Le vocabulaire est partagé, la taxonomie ne l'est pas : seuils de la lecture
// inter-membres, voir le bloc « Dans la base » plus bas.
const SEUIL_MEMBRES = 2   // en dessous, on ne dit même pas combien ils sont
const SEUIL_NOTATION = 3  // en dessous, pas de répartition A/B/C collective

/**
 * 0.2 — « Étudier un concept ». Un élève arrive ici depuis `/concepts` et veut
 * trois choses (demande de Brice, 31/08) : toutes ses notes sur ce concept, tous
 * ses screenshots de séance, et des stats sur le résultat d'usage et la notation.
 *
 * Deux sources de liens, à réunir sans privilégier l'une : `NoteTag` (la note
 * entière porte le concept) et `MessageTag` (un bloc le porte). Ce n'est pas un
 * détail d'implémentation : mesuré le 31/08, les deux membres qui taguent le plus
 * ont des habitudes OPPOSÉES — l'un tague 89 blocs et 4 notes, l'autre 51 notes et
 * 26 blocs. Ne lire qu'une des deux tables viderait l'écran pour l'un des deux.
 *
 * Vitesse (04/12/2026, retour de Brice : « latence nette au clic sur une carte
 * concept »). La page enchaînait une quinzaine d'attentes en série et environ 22
 * requêtes, dont deux qui rapatriaient tous les liens tag-séance (les siens pour
 * les concepts voisins, ceux de tous les membres pour « Dans la base »). Ces deux
 * lectures ne remontent plus que ce qui sert (un comptage SQL, la liste des
 * membres), et les lectures indépendantes partent ensemble après celle du tag.
 * L'affichage et les contrôles d'accès sont inchangés.
 */
export default async function PageConcept({ params }: { params: Promise<{ tagId: string }> }) {
  const { tagId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')
  const userId = user.id

  // ⚠️ Doctrine sécurité du journal : tout résolveur est borné au userId de la
  // session. Le tag d'un autre membre rend 404, jamais ses données.
  // Les blocs tagués sont lus directement (une requête au lieu de MessageTag puis
  // Message), bornés au même tag DE CE MEMBRE : ils ne servent qu'après le 404.
  const [tag, blocs] = await Promise.all([
    prisma.tag.findFirst({
      where: { id: tagId, userId },
      include: { notes: { select: { noteId: true } } },
    }),
    prisma.message.findMany({
      where: { tags: { some: { tagId, tag: { userId } } } },
      select: { id: true, noteId: true, type: true, content: true, tradeRef: true, order: true },
    }),
  ])
  if (!tag) notFound()
  // Ses séries de backtest sur ce concept (lot 2) : lues en même temps que le reste.
  const backtestsLus = seriesDuConcept(userId, tag.id)

  const notesDirectes = new Set(tag.notes.map(n => n.noteId))
  const idsSeances = new Set<string>([...notesDirectes, ...blocs.map(b => b.noteId)])

  // Toutes les lectures qui ne dépendent que du tag partent ensemble.
  const [
    { seancesBrutes, annotations, autres },
    { membres, annosCollectives },
    liensTrades,
    [sesNotes, blocsQuiMentionnent],
    ficheBrute,
    { synthesesBrutes, notesOrigine },
    [cours, glossaire, sensLu],
  ] = await Promise.all([
    lireSeances(userId, tagId, idsSeances),
    lireCollectif(tag.name),
    lireTrades(userId, tag),
    // ── Lot 3 : les notes qui en parlent sans le lien ──────────────────────
    // La capture IA a déjà lu ses notes (Note.concepts[]) ; le mot écrit en toutes
    // lettres compte aussi. Il confirme d'un clic, il ne saisit rien.
    Promise.all([
      prisma.note.findMany({
        where: { userId, deletedAt: null },
        select: { id: true, title: true, concepts: true, createdAt: true, firstSyncAt: true },
      }),
      tag.name.trim().length >= LONGUEUR_MIN_TEXTE
        ? prisma.message.findMany({
            where: { note: { userId, deletedAt: null }, content: { contains: tag.name.trim(), mode: 'insensitive' } },
            select: { noteId: true, content: true, type: true },
            take: 300,
          })
        : Promise.resolve([] as { noteId: string; content: string; type: string }[]),
    ]),
    // ── La fiche du concept (lot 5) ────────────────────────────────────────
    // Clé = le nom normalisé, pas le tagId : la fiche vaut pour tous ceux qui
    // emploient le mot, alors que chaque membre a sa propre ligne `Tag`.
    prisma.conceptFiche.findUnique({
      where: { nomNormalise: tag.name.trim().toLowerCase() },
    }),
    lireSyntheses(userId, tag.id),
    Promise.all([
      leconsDuConcept(userId, tag.name),
      termesDuConcept(tag.name),
      // Sigles (04/12/2026) : le sens que CE membre donne à ce concept (une
      // lecture indexée). Table absente = pas de question. La règle qui décide
      // de la question est dans sens-sigles-pur (sigle en capitales au
      // glossaire, ou nom à plusieurs sens), pas dans la forme du nom.
      lireSens(userId, tag.id),
    ]),
  ])
  const seanceParId = new Map(seancesBrutes.map(n => [n.id, n]))
  // Les captures d'une série de backtest portent le tag du concept (MessageTag) :
  // elles sont déjà dans la galerie. Il leur faut la légende de la série (« 3 · 5 min · No trade »).
  const idsSeries = seancesBrutes.filter(n => n.source === SOURCE_BACKTEST).map(n => n.id)
  const [backtests, capturesSeries] = await Promise.all([backtestsLus, capturesDesSeries(userId, idsSeries)])

  // ── Les chiffres ──────────────────────────────────────────────────────────
  // Le résultat est lu dans `Note.trades`, du JSON (source de vérité extension) :
  // pas de jointure SQL possible, on lit et on agrège ici. Et l'attribution se
  // fait à la SÉANCE, pas au trade : mesuré le 31/08, l'intersection entre les
  // blocs tagués et les blocs rattachés à un trade est exactement 0. Dire par
  // quel chemin le chiffre est calculé est donc une obligation, pas une nuance —
  // c'est le rôle du libellé côté composant.
  const resultats = { gain: 0, perte: 0, be: 0 }
  for (const n of seancesBrutes) {
    const segments = Array.isArray(n.trades) ? n.trades : []
    for (const s of segments) {
      if (!s || typeof s !== 'object') continue
      const outcome = (s as { outcome?: string }).outcome
      if (outcome === 'gain') resultats.gain++
      else if (outcome === 'perte') resultats.perte++
      else if (outcome === 'be') resultats.be++
    }
  }

  // Par LETTRE : 'C-' et 'B+' comptent (nuances 1.8.6). Jusqu'au 28/11 cette
  // page lisait la note exacte et ignorait toutes les notes nuancées.
  const notation = compterLettres(annotations.map(a => a.grade))
  const causes = { technique: 0, connaissance: 0, emotionnel: 0 } as Record<string, number>
  const gradesParSeance = new Map<string, string[]>()
  for (const a of annotations) {
    if (a.causeCategory && causes[a.causeCategory] !== undefined) causes[a.causeCategory]++
    if (a.noteId) {
      if (!gradesParSeance.has(a.noteId)) gradesParSeance.set(a.noteId, [])
      gradesParSeance.get(a.noteId)!.push(a.grade)
    }
  }

  // ── Galerie et références ────────────────────────────────────────────────
  const captures: DonneesConcept['captures'] = []
  const blocsTexteParSeance = new Map<string, { id: string; texte: string; tradeRef: string | null }[]>()
  const legendeSerie = (id: string) => capturesSeries.get(id)
  for (const b of blocs.sort((x, y) => x.order - y.order)) {
    const seance = seanceParId.get(b.noteId)
    if (!seance) continue
    const { imgSrc, text } = parseBlockContent(b.content, b.type)
    if (imgSrc) {
      const s = legendeSerie(b.id)
      captures.push({
        id: b.id, src: imgSrc, legende: s?.legende ?? text.slice(0, 120),
        seanceId: seance.id, seanceTitre: s?.titre ?? seance.title, date: jour(seance.createdAt ?? seance.firstSyncAt),
        ...(s ? { lien: s.lien } : {}),
      })
      continue
    }
    if (!text.trim()) continue // un bloc vide n'apprend rien
    if (!blocsTexteParSeance.has(b.noteId)) blocsTexteParSeance.set(b.noteId, [])
    blocsTexteParSeance.get(b.noteId)!.push({ id: b.id, texte: text, tradeRef: b.tradeRef })
  }

  const seances: DonneesConcept['seances'] = [...seanceParId.values()]
    .map(n => ({
      id: n.id,
      titre: n.title,
      favicon: n.favicon,
      date: jour(n.createdAt ?? n.firstSyncAt),
      horodatage: (n.createdAt ?? n.firstSyncAt).getTime(),
      porteLeConcept: notesDirectes.has(n.id),
      grades: gradesParSeance.get(n.id) ?? [],
      blocsTexte: blocsTexteParSeance.get(n.id) ?? [],
    }))
    // Antichronologique : la séance la plus récente d'abord.
    .sort((a, b) => b.horodatage - a.horodatage)

  // ── Les concepts voisins ─────────────────────────────────────────────────
  // Les autres concepts qui partagent une séance avec celui-ci (comptage fait en
  // SQL dans lireSeances, même règle que le balayage en mémoire d'avant).
  const voisins = autres
    .filter(v => v.partagees > 0)
    .sort((a, b) => b.partagees - a.partagees)
    .slice(0, 8)

  // ── « Dans la base » — la seule lecture inter-membres de l'app ───────────
  // Lue dans lireCollectif ; ici, seulement des nombres en sortent.
  let notationCollective: { A: number; B: number; C: number } | null = null
  let frictionBase: FrictionCollective | null = null
  if (annosCollectives) {
    const c = compterLettres(annosCollectives.map(a => a.grade))
    notationCollective = { A: c.A, B: c.B, C: c.C + c.D }
    frictionBase = frictionCollective(annosCollectives)
  }

  // ── La friction de CE membre (lot 5, SPEC §11.8) ─────────────────────────
  // Sans aucun seuil : ce sont ses propres jugements, avec sa propre phrase.
  const sesFrictions = frictionsDuMembre(annotations)
  const friction: DonneesConcept['friction'] = {
    causeDominante: sesFrictions.causeDominante,
    lignes: sesFrictions.frictions.map(f => {
      const s = f.noteId ? seanceParId.get(f.noteId) : undefined
      return {
        id: f.id, grade: f.grade, phrase: f.phrase, cause: f.cause,
        seanceId: s?.id ?? null, seanceTitre: s?.title ?? null,
        date: jour(new Date(f.horodatage)),
      }
    }),
    collective: frictionBase,
  }

  // ── Ses trades notés avec ce concept coché (04/12/2026) ─────────────────
  // Le lien concept <-> trade posé au moment de la notation (TradeConcept).
  // Table absente (migration non appliquée) : liensDuConcept rend null, tradesNotes
  // reste indéfini et la section ne s'affiche pas.
  // liensTrades porte aussi les annotations et les notes de ces trades.
  let tradesNotes: DonneesConcept['tradesNotes'] = liensTrades ? [] : undefined
  if (liensTrades && liensTrades.liens.length) {
    tradesNotes = tradesDuConcept(liensTrades)
      .map(t => ({ tradeRef: t.tradeRef, grade: t.grade, phrase: t.phrase, date: jour(new Date(t.horodatage)), noteId: t.noteId, noteTitre: t.noteTitre }))
  }

  const textesParNote = new Map<string, string[]>()
  for (const b of blocsQuiMentionnent) {
    const { text } = parseBlockContent(b.content, b.type)
    if (!text) continue
    if (!textesParNote.has(b.noteId)) textesParNote.set(b.noteId, [])
    textesParNote.get(b.noteId)!.push(text)
  }
  const suggestions = suggererNotes(
    tag.name,
    sesNotes.map(n => ({
      id: n.id, titre: n.title, concepts: n.concepts,
      textes: textesParNote.get(n.id) ?? [],
      horodatage: (n.createdAt ?? n.firstSyncAt).getTime(),
    })),
    idsSeances,
  ).map(s => ({ id: s.id, titre: s.titre, raison: s.raison, date: jour(new Date(s.horodatage)) }))

  type Tip = { angle: string; texte: string; source: string }
  let fiche: DonneesConcept['fiche'] = null
  if (ficheBrute && ficheBrute.statut !== 'rejete') {
    const tips = (Array.isArray(ficheBrute.tips) ? ficheBrute.tips : []) as unknown as Tip[]
    // PERSONNALISATION (SPEC §11.7b) : la fiche est la même pour tout le monde —
    // c'est ce qui la rend relisable par Brice — mais l'ORDRE des tips dépend de
    // ce que CE membre a posé. Qui collectionne les C sur ce concept voit d'abord
    // l'erreur fréquente ; qui aligne les A voit d'abord le geste juste.
    const enPeine = notation.C + notation.D > notation.A
    const ordonnes = [...tips].sort((a, b) => {
      const poids = (t: Tip) => (enPeine ? (t.angle === 'friction' ? 0 : 1) : (t.angle === 'geste' ? 0 : 1))
      return poids(a) - poids(b)
    })
    fiche = {
      definition: ficheBrute.definition,
      tips: ordonnes.filter(t => t.source), // un tip sans source ne s'affiche pas
      sources: (Array.isArray(ficheBrute.sources) ? ficheBrute.sources : []) as unknown as { oeuvre: string; reperage: string }[],
      corrigee: ficheBrute.corrigee,
      cadre: enPeine ? 'friction' : 'geste',
    }
  }

  // ── Ses « 1 + 1 = 3 » (table d'étude, brique C) ─────────────────────────
  const noteOrigine = new Map(notesOrigine.map(n => [n.id, { id: n.id, titre: n.title, date: jour(n.createdAt ?? n.firstSyncAt) }]))
  const syntheses: DonneesConcept['syntheses'] = synthesesBrutes.map(s => ({
    id: s.id,
    texte: s.content ?? '',
    notes: s.toEdges.flatMap(e => {
      const n = e.from.noteId ? noteOrigine.get(e.from.noteId) : undefined
      return n ? [n] : []
    }),
  }))

  const donnees: DonneesConcept = {
    cours,
    glossaire,
    sensSigle: { tagId: tag.id, nom: tag.name, tablePresente: sensLu.tablePresente, reponse: sensLu.reponse },
    syntheses,
    fiche,
    friction,
    suggestions,
    tradesNotes,
    backtests,
    collectif: {
      membres: membres >= SEUIL_MEMBRES ? membres : null,
      notation: notationCollective,
    },
    tag: { id: tag.id, name: tag.name, color: tag.color, category: tag.category },
    seances,
    captures,
    voisins,
    stats: {
      seances: seances.length,
      blocs: [...blocsTexteParSeance.values()].reduce((n, l) => n + l.length, 0),
      captures: captures.length,
      resultats,
      // Le D n'apparaît que s'il existe (opt-in extension, 24/09).
      notation: notation.D > 0
        ? { A: notation.A, B: notation.B, C: notation.C, D: notation.D }
        : { A: notation.A, B: notation.B, C: notation.C },
      causes: { technique: causes.technique, connaissance: causes.connaissance, emotionnel: causes.emotionnel },
    },
  }

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }}>
      <ConceptStudy donnees={donnees} />
    </CanvasShell>
  )
}

/**
 * Ses séances sur ce concept, ses notations dessus, et le nombre de séances que
 * chacun de ses autres concepts partage avec elles.
 *
 * Les notes supprimées sont exclues ici — et leurs blocs le sont donc aussi
 * dans la page, sinon la galerie afficherait des captures d'une séance effacée.
 * Les annotations sont lues en même temps que les séances, puis gardées si leur
 * séance a survécu à ce filtre : même ensemble qu'en les lisant après.
 */
async function lireSeances(userId: string, tagId: string, idsSeances: Set<string>) {
  const ids = [...idsSeances]
  const [seancesBrutes, annotationsBrutes] = await Promise.all([
    prisma.note.findMany({
      where: { id: { in: ids }, userId, deletedAt: null },
      select: { id: true, title: true, favicon: true, createdAt: true, firstSyncAt: true, trades: true, source: true },
    }),
    prisma.annotation.findMany({
      where: { userId, noteId: { in: ids } },
      select: { id: true, noteId: true, grade: true, phrase: true, causeCategory: true, createdAt: true },
    }),
  ])
  const vivantes = seancesBrutes.map(n => n.id)
  const garde = new Set(vivantes)
  const annotations = annotationsBrutes.filter(a => a.noteId !== null && garde.has(a.noteId))

  // Concepts voisins : jusqu'au 04/12 la page lisait TOUS ses tags avec tous
  // leurs liens (NoteTag, MessageTag, Message : quatre requêtes et des milliers
  // de lignes) pour compter en mémoire. Le comptage se fait maintenant en base :
  // séances distinctes, par la note entière ou par un bloc, parmi ses séances
  // vivantes sur ce concept. Bornée à son userId comme avant.
  const autres = vivantes.length
    ? await prisma.$queryRaw<{ id: string; name: string; color: string; partagees: number }[]>`
        select t.id, t.name, t.color, count(distinct s."noteId")::int as partagees
        from public."Tag" t
        join (
          select nt."tagId", nt."noteId" from public."NoteTag" nt
          where nt."noteId" = any(${vivantes}::text[])
          union
          select mt."tagId", m."noteId" from public."MessageTag" mt
          join public."Message" m on m.id = mt."messageId"
          where m."noteId" = any(${vivantes}::text[])
        ) s on s."tagId" = t.id
        where t."userId" = ${userId} and t.id <> ${tagId}
        group by t.id, t.name, t.color`
    : []
  return { seancesBrutes, annotations, autres }
}

/**
 * « Dans la base » — la seule lecture inter-membres de l'app.
 *
 * ⚠️ EXCEPTION DÉLIBÉRÉE à la doctrine « tout résolveur borné au userId de la
 * session ». Elle est tenue dans un cadre strict, à ne pas élargir sans y
 * repenser : il ne remonte d'ici que des NOMBRES. Jamais un nom, jamais un
 * titre de note, jamais un verbatim, jamais un userId. Rien de ce qui sort de
 * ce bloc ne permet de savoir QUI a écrit quoi.
 *
 * Deux seuils, et le premier argument n'est pas la vie privée mais la QUALITÉ :
 * une note posée par une seule personne n'est pas une tendance, c'est une
 * anecdote — la servir comme un enseignement transformerait la mauvaise journée
 * de quelqu'un en vérité générale. Que ça protège aussi l'anonymat vient après.
 *
 * Le vocabulaire est partagé, la taxonomie ne l'est pas : chaque membre a sa
 * propre ligne `Tag`. La clé de rapprochement est donc le NOM, insensible à la
 * casse (`tp` et `TP` coexistaient encore ce matin).
 *
 * Vitesse (04/12) : on ne lit plus d'abord tous les liens de tous les membres.
 * Le nombre de membres vient des seules lignes `Tag` ; les annotations de leurs
 * séances ne sont lues qu'au-delà du seuil, par un filtre de relation qui
 * reprend les deux chemins (note entière, bloc) et l'exclusion des notes
 * supprimées.
 */
async function lireCollectif(nom: string) {
  const memeConcept = await prisma.tag.findMany({
    where: { name: { equals: nom, mode: 'insensitive' } },
    select: { id: true, userId: true },
  })
  const membres = new Set(memeConcept.map(t => t.userId)).size
  if (membres < SEUIL_NOTATION) return { membres, annosCollectives: null }
  const ids = memeConcept.map(t => t.id)
  const annosCollectives = await prisma.annotation.findMany({
    where: {
      note: {
        deletedAt: null,
        OR: [
          { tags: { some: { tagId: { in: ids } } } },
          { messages: { some: { tags: { some: { tagId: { in: ids } } } } } },
        ],
      },
    },
    // ← rien d'autre ne doit jamais être sélectionné ici : ni phrase, ni noteId.
    // userId ne sert qu'à compter les membres distincts et ne sort pas de la page.
    select: { userId: true, grade: true, causeCategory: true },
  })
  return { membres, annosCollectives }
}

/** Ses trades notés avec ce concept coché : null si la table TradeConcept manque. */
async function lireTrades(userId: string, tag: { id: string }) {
  const liens = await liensDuConcept(userId, tag.id)
  if (!liens) return null
  if (!liens.length) return { liens, annotations: [], notes: [] }
  const refs = [...new Set(liens.map(l => l.tradeRef))]
  const annotations = await prisma.annotation.findMany({
    where: { userId, tradeRef: { in: refs } },
    select: { tradeRef: true, noteId: true, grade: true, phrase: true, createdAt: true },
  })
  const idsNotes = [...new Set([...liens.map(l => l.noteId), ...annotations.map(a => a.noteId)]
    .filter((x): x is string => !!x))]
  const notes = idsNotes.length
    ? await prisma.note.findMany({ where: { id: { in: idsNotes }, userId, deletedAt: null }, select: { id: true, title: true } })
    : []
  return { liens, annotations, notes }
}

/**
 * Ses « 1 + 1 = 3 » : les phrases qu'il a écrites en reliant deux notes, rangées
 * dans CE concept, dans SON ordre. Nœuds kind 'synthese' de ses canvas, bornés à
 * son userId.
 */
async function lireSyntheses(userId: string, tagId: string) {
  const synthesesBrutes = trierSyntheses(await prisma.canvasNode.findMany({
    where: { kind: KIND_SYNTHESE, tagId, canvas: { userId } },
    select: { id: true, content: true, orderInParent: true, toEdges: { select: { from: { select: { noteId: true } } } } },
  }))
  const idsOrigine = [...new Set(synthesesBrutes.flatMap(s => s.toEdges.map(e => e.from.noteId).filter((x): x is string => !!x)))]
  const notesOrigine = idsOrigine.length
    ? await prisma.note.findMany({
        where: { id: { in: idsOrigine }, userId, deletedAt: null },
        select: { id: true, title: true, createdAt: true, firstSyncAt: true },
      })
    : []
  return { synthesesBrutes, notesOrigine }
}
