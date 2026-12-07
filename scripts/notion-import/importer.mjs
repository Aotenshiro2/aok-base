// Import des espaces Notion de Brice dans SON compte du Journal (07/12/2026,
// lot 7 du chantier « méthode Notion »). Logique pure : src/lib/import-notion-pur.ts.
//
//   node scripts/notion-import/importer.mjs <fichier.json> --user <uuid>            (essai, le défaut)
//   node scripts/notion-import/importer.mjs <fichier.json> --user <uuid> --essai
//   node scripts/notion-import/importer.mjs <fichier.json> --user <uuid> --vrai
//
// --essai (défaut) : aucune connexion, rien d'écrit ; imprime ce qui serait
//   créé (formation, épisodes, notes, blocs, séries, journées, captures, images
//   à télécharger) et les anomalies.
// --vrai : écrit. Refuse sans --user, et tant qu'une anomalie bloquante reste.
//   Relançable sans doublon (voir « Idempotence »).
//
// ─── Format du fichier JSON (lu par la session navigateur dans Notion) ─────
//
// { "version": 1, "pages": [ <page>, ... ] }        (ou directement [ <page>, ... ])
//
// <page> :
//   id      (obligatoire) id Notion de la page, 6 à 64 caractères [A-Za-z0-9-]
//   titre   (obligatoire) titre de la page, mot pour mot (« Episode 01 », « Episode 15 Devoir »)
//   sorte   (obligatoire) 'episode' | 'devoir' | 'backtest' | 'racine'
//           episode  : une page « Episode NN » ou « Real Results » d'ICT Study 2022.
//                      L'ORDRE DES PAGES 'episode' DANS LE FICHIER = l'ordre des épisodes.
//           devoir   : « Episode 15 Devoir ».
//           backtest : la page « ICT Backtest 2022 » (toute la page, une seule).
//           racine   : pages mères (ICT Study 2022...) : lues, rien d'importé.
//   url     (facultatif) adresse Notion de la page (repli de la note d'un épisode sans vidéo)
//   blocs   (obligatoire, peut être vide) liste ORDONNÉE de <bloc>
//
// <bloc> :
//   id       (obligatoire) id Notion du bloc (clé d'idempotence)
//   type     (obligatoire) 'h1' | 'h2' | 'h3' | 'paragraphe' | 'callout' | 'image'
//            | 'video' | 'lien' | 'toggle' | 'liste' | 'citation' | 'separateur'
//   texte    texte brut, mot pour mot (titre du toggle pour un toggle ; texte du
//            lien pour un lien ; vide pour une image). Retours à la ligne en \n.
//   url      obligatoire pour image (adresse signée Notion, téléchargée par le
//            script), video (YouTube) et lien (TradingView...)
//   legende  facultatif : légende d'une image (ou d'une vidéo), mot pour mot
//   enfants  facultatif : liste ordonnée de <bloc> (contenu d'un toggle, d'un
//            titre-toggle, d'un callout, sous-éléments d'une liste)
//
// Lecture attendue d'ICT Backtest 2022 : les titres « Episode N) » (h1-h3 ou
// paragraphe, ou titre-toggle avec enfants) puis, dessous, un toggle par
// concept. Dans le toggle : « Notes : » (toggle ou paragraphe) = texte de la
// série ; les images = une journée chacune, numérotée par le chiffre en tête de
// la légende (sinon dans l'ordre) ; les sous-toggles « 5min » / « 1min » = les
// unités (la seconde = la variante sur les mêmes journées).
// Depuis la 0.1.13 :
// - une image des « Notes : » (même dans un callout) = une capture du concept,
//   taguée, dans la note de la série aux places 4 à 99, sa légende en texte
//   juste après ; la page de la série la montre sous les notes ;
// - une image dans un élément de liste = une journée, le texte de l'élément
//   en tête du verdict ;
// - un sous-toggle nommé avec images (« Ny to Ny », « London to Ny ») : ses
//   journées suivent celles déjà lues, son titre en tête de chaque verdict ;
// - un concept à 3 sous-toggles avec images ou plus (Power Of 3) = une série
//   par sous-toggle, toutes sur le tag du concept ;
// - « Toggle Modèle. » et « Vrai » sont ignorés ;
// - chaque image de la page est comptée : une image que le plan ne reprend pas
//   est nommée et BLOQUE l'écriture.
//
// ─── Ce qui est écrit ──────────────────────────────────────────────────────
//
// - Cours libre « ICT Mentorship 2022 » (CoursLibre, plateforme youtube,
//   origine 'import_notion'), un CoursLibreEpisode par page 'episode' (titre de
//   la page, titreAnglais = premier titre de la page, url = première vidéo).
// - Une note par épisode : source 'import-notion' (hors pull du Carnet, hors
//   calendrier), Note.cours = { plateforme, formation, lecon, url, manuel,
//   coursLibreId, episodeId } (rattachement du lot 1), un Message par bloc.
// - Le devoir : note source 'devoir' (lot 4), rattachée à la formation libre.
// - Une série par toggle de concept : note source 'backtest' (lot 2), sur le tag
//   du concept (retrouvé par son nom, puis par le glossaire ; sinon créé, relié
//   au terme du glossaire par TagSens s'il n'y a qu'un sens) ; chaque capture
//   porte le tag (MessageTag).
// - Images : téléchargées depuis Notion et déposées dans le bucket Supabase
//   « extension-images », chemin <userId>/images/notion-<id du bloc>.<ext>
//   (comme POST /api/notes/[id]/messages/upload), puis l'adresse publique
//   durable est écrite dans le Message. 8 Mo au plus par image.
// - Aucune « version du jour » (NoteVersion) : on écrit directement en base,
//   sans capturerAvantEcriture.
//
// ─── Idempotence ───────────────────────────────────────────────────────────
//
// Formation : (userId, origine 'import_notion', titre). Épisode : (formation,
// titre de la page). Note : Note.extensionNoteId = « notion:<id de la page ou
// du toggle> ». Bloc d'une note d'épisode : Message.extensionMessageId =
// « notion:<id du bloc> ». Bloc d'un devoir ou d'une série : la clé et la place
// du lot (déterministes depuis Notion). Seul ce qui manque est créé ; rien de
// déjà posé n'est réécrit ni supprimé.
//
// Variables (.env.local du Journal) : DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY. Aucune clé ni adresse signée n'est affichée.

import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import '../resoudre-ts.mjs'

const P = await import('../../src/lib/import-notion-pur.ts')

const args = P.lireArguments(process.argv.slice(2))
if ('erreur' in args) {
  console.error(`Refusé : ${args.erreur}`)
  console.error('Usage : node scripts/notion-import/importer.mjs <fichier.json> --user <uuid> [--essai | --vrai]')
  process.exit(2)
}

let brut
try {
  brut = JSON.parse(readFileSync(path.resolve(args.fichier), 'utf8'))
} catch (err) {
  console.error(`Fichier illisible : ${err.message}`)
  process.exit(2)
}

const lu = P.lireEntree(brut)
const plan = P.planifier(lu.pages, lu.anomalies)
const c = P.compter(plan)

console.log(`Import Notion : ${args.vrai ? 'VRAI (écriture)' : 'ESSAI (rien n\'est écrit)'}, compte ${args.userId}`)
console.log(`  formation          : ${c.formations} (« ${P.FORMATION} », ${P.PLATEFORME})`)
console.log(`  épisodes           : ${c.episodes}`)
console.log(`  notes              : ${c.notes} (${c.episodes} d'épisodes, ${c.devoirs} devoir(s), ${c.series} série(s))`)
console.log(`  blocs (Message)    : ${c.blocs}`)
console.log(`  séries de backtest : ${c.series} sur ${c.concepts} concept(s), ${c.journees} journée(s), ${c.captures} capture(s) de journées, ${c.imagesNotes} image(s) de notes`)
console.log(`  images à télécharger : ${c.images}`)
console.log(`  images des pages   : ${c.imagesPage}, reprises ${c.imagesReprises}, non reprises ${c.imagesPage - c.imagesReprises}`)
console.log(`  pages racine lues  : ${plan.racines.length}`)
for (const e of plan.episodes) console.log(`    épisode ${e.ordre}. ${e.titre}${e.titreAnglais ? ` | ${e.titreAnglais}` : ''} : ${e.blocs.length} bloc(s)${e.video ? '' : ', sans vidéo'}`)
for (const d of plan.devoirs) console.log(`    devoir « ${d.titre} » : ${d.blocs.length} bloc(s)`)
for (const s of plan.series) console.log(`    série « ${s.titre} »${s.episode ? ` (${s.episode})` : ''} : ${s.unites.join(' + ')}, ${s.jours[0]}${s.jours[1] ? ` + ${s.jours[1]}` : ''} journée(s), ${s.blocs.filter(b => b.type === 'image').length - s.imagesNotes} capture(s)${s.imagesNotes ? `, ${s.imagesNotes} image(s) de notes` : ''}, ${s.blocs.length} bloc(s)`)
console.log(`  anomalies          : ${c.anomalies} (dont ${c.bloquantes} bloquante(s))`)
for (const a of plan.anomalies) console.log(`    ${a.bloquante ? '[BLOQUANTE] ' : ''}${a.page}${a.bloc ? ` [${a.bloc}]` : ''} : ${a.message}`)

if (!args.vrai) process.exit(0)
if (c.bloquantes) {
  console.error('Refusé : anomalies bloquantes, rien n\'est écrit.')
  process.exit(1)
}

// ─── Écriture ────────────────────────────────────────────────────────────

;(function chargerEnv() {
  const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  const candidats = [path.join(racine, '.env.local'), path.join(racine, '.env'), path.join(homedir(), 'Projects/Aoknowledge/apps/journal-d-etude/.env.local')]
  for (const f of candidats) {
    if (!existsSync(f)) continue
    for (const ligne of readFileSync(f, 'utf8').split('\n')) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(ligne)
      if (!m || process.env[m[1]] !== undefined) continue
      process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  }
})()
for (const v of ['DATABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
  if (!process.env[v]) { console.error(`Variable manquante : ${v}`); process.exit(1) }
}

const { PrismaClient } = await import('@prisma/client')
const { createClient } = await import('@supabase/supabase-js')
const prisma = new PrismaClient()
const stockage = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const userId = args.userId
const bilan = { formation: 'déjà là', episodesCrees: 0, notesCreees: 0, blocsCrees: 0, imagesDeposees: 0, imagesDejaLa: 0, tagsCrees: 0, erreurs: [] }

/** Télécharge l'image Notion et la dépose ; renvoie l'adresse durable, null en cas d'échec. */
async function deposerImage(source, idNotion) {
  try {
    const r = await fetch(source)
    if (!r.ok) throw new Error(`téléchargement ${r.status}`)
    const mime = (r.headers.get('content-type') ?? 'image/jpeg').split(';')[0].trim()
    if (!mime.startsWith('image/')) throw new Error(`pas une image (${mime})`)
    const octets = Buffer.from(await r.arrayBuffer())
    if (octets.length > P.IMAGE_MAX_OCTETS) throw new Error(`image de ${octets.length} octets (max ${P.IMAGE_MAX_OCTETS})`)
    const chemin = `${userId}/images/${P.nomImage(idNotion, mime)}`
    const { error } = await stockage.storage.from('extension-images').upload(chemin, octets, { upsert: true, contentType: mime })
    if (error) throw new Error(error.message)
    bilan.imagesDeposees++
    return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/extension-images/${chemin}`
  } catch (err) {
    bilan.erreurs.push(`image ${idNotion} : ${err.message}`)
    return null
  }
}

/** La note retrouvée par sa clé Notion, sinon créée. */
async function noteDe(cle, creer) {
  const n = await prisma.note.findFirst({ where: { userId, extensionNoteId: cle, deletedAt: null }, select: { id: true } })
  if (n) return n.id
  const cree = await prisma.note.create({ data: { userId, extensionNoteId: cle, ...creer }, select: { id: true } })
  bilan.notesCreees++
  return cree.id
}

/** Crée les blocs qui manquent dans la note. */
async function poserBlocs(noteId, blocs, tagId = null) {
  const existants = await prisma.message.findMany({ where: { noteId }, select: { extensionMessageId: true, order: true, type: true } })
  const manquants = P.blocsManquants(blocs, existants)
  bilan.imagesDejaLa += blocs.filter(b => b.type === 'image').length - manquants.filter(b => b.type === 'image').length
  for (const b of manquants) {
    let content = b.html
    if (b.type === 'image') {
      content = await deposerImage(b.image.source, b.image.idNotion)
      if (!content) continue
    }
    try {
      await prisma.message.create({
        data: {
          noteId, type: b.type, content, order: b.ordre, extensionMessageId: b.idExt,
          ...(b.tag && tagId ? { tags: { create: { tagId } } } : {}),
        },
      })
      bilan.blocsCrees++
    } catch (err) {
      bilan.erreurs.push(`bloc ${b.idExt} (${b.ordre}) : ${err.message}`)
    }
  }
}

try {
  await prisma.$queryRaw`select 1 from public."CoursLibre" limit 1`

  // 1. La formation et ses épisodes.
  let coursId = null
  if (plan.episodes.length || plan.devoirs.length) {
    const deja = await prisma.$queryRaw`
      select id::text as id from public."CoursLibre"
      where "userId" = ${userId} and origine = ${P.ORIGINE} and titre = ${P.FORMATION} and "deletedAt" is null
      order by "creeLe" asc limit 1`
    if (deja[0]) coursId = deja[0].id
    else {
      const rows = await prisma.$queryRaw`
        insert into public."CoursLibre" ("userId", "titre", "plateforme", "origine")
        values (${userId}, ${P.FORMATION}, ${P.PLATEFORME}, ${P.ORIGINE})
        returning id::text as id`
      coursId = rows[0].id
      bilan.formation = 'créée'
    }
  }

  for (const e of plan.episodes) {
    const deja = await prisma.$queryRaw`
      select id::text as id from public."CoursLibreEpisode" where "coursId" = ${coursId}::uuid and titre = ${e.titre} limit 1`
    let episodeId
    if (deja[0]) {
      episodeId = deja[0].id
      await prisma.$executeRaw`
        update public."CoursLibreEpisode" set ordre = ${e.ordre},
          "titreAnglais" = coalesce("titreAnglais", ${e.titreAnglais}), url = coalesce(url, ${e.video}), "modifieLe" = now()
        where id = ${episodeId}::uuid`
    } else {
      const rows = await prisma.$queryRaw`
        insert into public."CoursLibreEpisode" ("coursId", "ordre", "titre", "titreAnglais", "url")
        values (${coursId}::uuid, ${e.ordre}, ${e.titre}, ${e.titreAnglais}, ${e.video})
        returning id::text as id`
      episodeId = rows[0].id
      bilan.episodesCrees++
    }
    const noteId = await noteDe(e.cleNote, { title: e.titre, source: P.SOURCE_IMPORT_NOTION, cours: P.coursDeLEpisode(e, coursId, episodeId) })
    await poserBlocs(noteId, e.blocs)
    console.log(`  ok épisode ${e.ordre}. ${e.titre}`)
  }
  if (coursId) await prisma.$executeRaw`update public."CoursLibre" set "modifieLe" = now() where id = ${coursId}::uuid`

  // 2. Le devoir.
  for (const d of plan.devoirs) {
    const noteId = await noteDe(d.cleNote, { title: d.titre, source: 'devoir', cours: P.coursDuDevoirImporte(coursId) })
    await poserBlocs(noteId, d.blocs)
    console.log(`  ok devoir « ${d.titre} »`)
  }

  // 3. Les séries de backtest.
  if (plan.series.length) {
    const tags = (await prisma.tag.findMany({
      where: { userId }, select: { id: true, name: true, category: true, sens: { where: { userId }, select: { termeId: true } } },
    })).map(t => ({ id: t.id, name: t.name, category: t.category, termeId: t.sens[0]?.termeId ?? null }))
    const termes = await prisma.glossaireTerme.findMany({
      where: { statut: 'valide' },
      select: { id: true, terme: true, synonymes: true, anglais: true, definition: true, passages: true },
    }).then(l => l.map(t => ({ ...t, nbPages: t.passages.length })))
    for (const s of plan.series) {
      const r = P.resoudreTag(s.concept, tags, termes)
      let tagId
      if (r.type === 'existant') tagId = r.tagId
      else {
        const tag = await prisma.tag.upsert({
          where: { name_userId: { name: r.nom, userId } }, create: { name: r.nom, userId }, update: {}, select: { id: true, name: true, category: true },
        })
        tagId = tag.id
        if (r.termeId) {
          await prisma.tagSens.upsert({
            where: { userId_tagId: { userId, tagId } }, create: { userId, tagId, termeId: r.termeId }, update: {},
          })
        }
        if (!tags.some(t => t.id === tag.id)) { tags.push({ ...tag, termeId: r.termeId }); bilan.tagsCrees++ }
      }
      const noteId = await noteDe(s.cleNote, { title: s.titre, source: 'backtest', cours: P.coursDeLaSerieImportee(tagId, s) })
      await poserBlocs(noteId, s.blocs, tagId)
      console.log(`  ok série « ${s.titre} » (tag ${r.type === 'existant' ? `${r.nom}, trouvé par ${r.par}` : `${r.nom}, créé`})`)
    }
  }
} catch (err) {
  bilan.erreurs.push(`arrêt : ${err.message}`)
} finally {
  await prisma.$disconnect()
}

console.log(`Bilan : formation ${bilan.formation}, ${bilan.episodesCrees} épisode(s) créé(s), ${bilan.notesCreees} note(s) créée(s), ${bilan.blocsCrees} bloc(s) créé(s), ${bilan.imagesDeposees} image(s) déposée(s) sur ${c.images} prévue(s) (page : ${c.imagesPage}), ${bilan.tagsCrees} tag(s) créé(s)`)
console.log(`Images : ${bilan.imagesDeposees} déposée(s) ici, ${bilan.imagesDejaLa} déjà en base d'un passage précédent, ${c.images - bilan.imagesDeposees - bilan.imagesDejaLa} manquante(s)`)
if (bilan.erreurs.length) {
  console.log(`Erreurs (${bilan.erreurs.length}) :`)
  for (const e of bilan.erreurs) console.log(`  ${e}`)
  process.exit(1)
}
