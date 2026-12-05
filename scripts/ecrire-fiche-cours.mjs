// Depose (ou met a jour) la fiche de cours cachee d'une lecon (05/12/2026).
//
//   node scripts/ecrire-fiche-cours.mjs <dossier epNN> [--essai] [--hors-ligne] [--verdict-valide]
//
// --verdict-valide : Brice a valide le verdict de l'episode. Sans ce drapeau,
// la partie « Ce que le test a montre » est ecrite mais le Journal ne la sert
// pas (choix A, 05/12). Une fiche deja validee le reste : relancer sans le
// drapeau ne la remet pas en retenue.
//
// Le dossier contient 04-fiche-eleve.md : une ligne « id Académie : <uuid> »
// (le lecon_id), un premier titre « # ... » (le titre), des images PNG en
// liens Markdown relatifs.
//
// Ce que fait le script :
//   1. lit la fiche, son id de lecon, son titre et ses images relatives ;
//   2. recompresse chaque image avec sharp : 1600 px de large au plus, webp
//      qualite 80 (les PNG source font 1920x1080) ;
//   3. verifie que la table academie_fiches existe (sinon : stop, migration a
//      appliquer) et que la lecon existe dans academie_lecons ;
//   4. envoie les images dans le bucket prive academie-ressources sous
//      fiches/<leconId>/<nom>.webp (ecrase a la mise a jour) ;
//   5. ecrit la ligne (upsert sur lecon_id) : titre, contenu ou chaque lien
//      d'image relatif est remplace par sa cle (la route GET /api/academie/fiche
//      le reecrit en url https absolue au service), images [{ cle, alt }],
//      statut 'brouillon', auteur 'orchestre-testeur', maj_le = now().
//      Passer en 'relue' est un autre geste (Brice), pas celui-ci.
//
// --essai : lit, recompresse dans un dossier temporaire et affiche ce qui
//   serait ecrit (titre, nombre d'images, tailles). N'ecrit rien. Fait quand
//   meme les deux verifications en LECTURE (table, lecon) si la base est
//   configuree, sauf avec --hors-ligne (aucune connexion du tout).
//
// Variables (.env.local du Journal) : DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY. Aucune cle ni url signee n'est affichee.

import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BUCKET_IMAGES_FICHE, clesDesImages, imagesRelatives, lireIdAcademie, reecrireLiensImages, sansPartieTest, titreDuMarkdown,
} from '../src/lib/academie/fiche-pur.ts'

const MIGRATION = 'prisma/migrations-manual/20261205120000_academie_fiches.sql'
const FICHIER = '04-fiche-eleve.md'
const LARGEUR_MAX = 1600
const QUALITE = 80
const AUTEUR = 'orchestre-testeur'

const args = process.argv.slice(2)
const essai = args.includes('--essai')
const verdictValide = args.includes('--verdict-valide')
const horsLigne = args.includes('--hors-ligne')
const dossier = args.find(a => !a.startsWith('--'))

const stop = (message) => { console.error(`ARRET : ${message}`); process.exit(1) }
const ko = (n) => `${(n / 1024).toFixed(0)} Ko`

if (!dossier) stop('usage : node scripts/ecrire-fiche-cours.mjs <dossier epNN> [--essai] [--hors-ligne] [--verdict-valide]')

// .env.local : celui du depot, sinon celui du Journal principal. Les variables deja posees gagnent.
function chargerEnv() {
  const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const candidats = [path.join(racine, '.env.local'), path.join(homedir(), 'Projects/Aoknowledge/apps/journal-d-etude/.env.local')]
  const fichier = candidats.find(existsSync)
  if (!fichier) return null
  for (const ligne of readFileSync(fichier, 'utf8').split(/\r?\n/)) {
    const m = ligne.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (!m || process.env[m[1]] !== undefined) continue
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return fichier
}

// 1. La fiche.
const chemin = path.join(dossier, FICHIER)
if (!existsSync(chemin)) stop(`${FICHIER} introuvable dans ${dossier}`)
const md = readFileSync(chemin, 'utf8')
const leconId = lireIdAcademie(md)
if (!leconId) stop(`pas de ligne « id Académie : <uuid> » dans ${FICHIER}`)
const titre = titreDuMarkdown(md)
if (!titre) stop(`pas de titre « # ... » dans ${FICHIER}`)

const relatives = imagesRelatives(md)
const manquantes = relatives.filter(i => !existsSync(path.join(dossier, i.chemin)))
if (manquantes.length) stop(`images introuvables : ${manquantes.map(i => i.chemin).join(', ')}`)
const cles = clesDesImages(leconId, relatives.map(i => i.chemin))
const contenu = reecrireLiensImages(md, cles)
const images = relatives.map(i => ({ cle: cles.get(i.chemin), alt: i.alt }))

// 2. La recompression.
const { default: sharp } = await import('sharp')
const sorties = []
for (const i of relatives) {
  const source = readFileSync(path.join(dossier, i.chemin))
  const octets = await sharp(source).resize({ width: LARGEUR_MAX, withoutEnlargement: true }).webp({ quality: QUALITE }).toBuffer()
  const meta = await sharp(octets).metadata()
  sorties.push({ chemin: i.chemin, cle: cles.get(i.chemin), octets, avant: source.length, largeur: meta.width, hauteur: meta.height })
}

console.log(`fiche   : ${titre}`)
console.log(`lecon   : ${leconId}`)
console.log(`contenu : ${contenu.length} caracteres`)
console.log(`test    : ${!sansPartieTest(contenu).retire ? 'aucune partie « Ce que le test a montre »' : verdictValide ? 'partie servie (verdict valide)' : 'partie ecrite, retenue tant que le verdict n est pas valide'}`)
console.log(`images  : ${sorties.length} (bucket ${BUCKET_IMAGES_FICHE})`)
for (const s of sorties) console.log(`  ${s.chemin} -> ${s.cle}  ${ko(s.avant)} -> ${ko(s.octets.length)}  ${s.largeur}x${s.hauteur}`)

if (essai) {
  const tmp = mkdtempSync(path.join(tmpdir(), 'fiche-cours-'))
  for (const s of sorties) writeFileSync(path.join(tmp, path.basename(s.cle)), s.octets)
  writeFileSync(path.join(tmp, 'contenu.md'), contenu)
  console.log(`essai   : images et contenu recompresses dans ${tmp}`)
}

if (essai && horsLigne) {
  console.log('essai hors ligne : aucune connexion, rien ecrit.')
  process.exit(0)
}

// 3. Les verifications en lecture.
const envLu = chargerEnv()
if (!process.env.DATABASE_URL) stop(`DATABASE_URL absente (${envLu ? 'pas dans ' + envLu : 'aucun .env.local trouve'})`)
const { PrismaClient } = await import('@prisma/client')
const prisma = new PrismaClient()
try {
  const [{ table }] = await prisma.$queryRawUnsafe(`select to_regclass('public.academie_fiches')::text as table`)
  if (!table) stop(`table academie_fiches absente : migration ${MIGRATION} pas encore appliquee`)
  const lecons = await prisma.$queryRawUnsafe(`select titre from public.academie_lecons where id = $1::uuid`, leconId)
  if (!lecons.length) stop(`lecon ${leconId} absente de academie_lecons`)
  console.log(`base    : table presente, lecon trouvee (« ${lecons[0].titre} »)`)

  if (essai) {
    console.log('essai : rien ecrit.')
  } else {
    // 4. Les images.
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim()
    const cle = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim()
    if (!url || !cle) stop('NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY absente')
    const { createClient } = await import('@supabase/supabase-js')
    const s = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } })
    for (const o of sorties) {
      const { error } = await s.storage.from(BUCKET_IMAGES_FICHE).upload(o.cle, o.octets, { contentType: 'image/webp', upsert: true, cacheControl: '3600' })
      if (error) stop(`envoi de ${o.cle} refuse (${error.name ?? 'erreur'})`)
      console.log(`  envoyee ${o.cle}`)
    }

    // 5. La ligne.
    await prisma.$executeRawUnsafe(
      `insert into public.academie_fiches (lecon_id, titre, contenu, images, statut, auteur, verdict_valide, maj_le)
       values ($1::uuid, $2, $3, $4::jsonb, 'brouillon', $5, $6, now())
       on conflict (lecon_id) do update set
         titre = excluded.titre, contenu = excluded.contenu, images = excluded.images,
         statut = 'brouillon', auteur = excluded.auteur,
         verdict_valide = academie_fiches.verdict_valide or excluded.verdict_valide, maj_le = now()`,
      leconId, titre, contenu, JSON.stringify(images), AUTEUR, verdictValide)
    console.log(`ecrite  : fiche de ${leconId}, statut brouillon${verdictValide ? ', verdict valide' : ''}`)
  }
} catch (err) {
  if (/42P01/.test(String(err?.message ?? err)) || err?.meta?.code === '42P01') {
    stop(`table academie_fiches absente : migration ${MIGRATION} pas encore appliquee`)
  }
  stop(String(err?.message ?? err).split('\n')[0].slice(0, 200))
} finally {
  await prisma.$disconnect()
}
