// Glossaire du Journal (01/12/2026) : import des termes préparés en JSON.
//
//   set -a && . ./.env && set +a && node scripts/importer-glossaire.mjs [--essai] <fichier.json>...
//
// Fichiers dans l'ordre de priorité (le premier qui prend un nom le garde) :
// les textes de Brice et le PDF Maîtrise des Marchés d'abord, puis les termes
// reformulés (ict_reformule) et ceux rédigés par l'IA (ia). Un terme dont le nom,
// un synonyme ou le nom anglais est déjà pris n'est pas importé : ses synonymes
// libres rejoignent le terme qui l'a pris.
// Statut : brice et pdf_mdm = 'valide' (c'est le contenu de Brice), le reste =
// 'propose' (l'équipe valide). Rejouable : on conflict do nothing, une ligne déjà
// en base (corrigée ou validée par l'équipe) n'est jamais touchée.
// --essai : rien n'est écrit, les comptes sont affichés.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'

const args = process.argv.slice(2)
const essai = args.includes('--essai')
const fichiers = args.filter(a => !a.startsWith('--'))
if (!fichiers.length) { console.error('usage : importer-glossaire.mjs [--essai] <fichier.json>...'); process.exit(1) }

const PRIORITE = { brice: 0, pdf_mdm: 1, ict_reformule: 2, ia: 3 }
const VALIDE = new Set(['brice', 'pdf_mdm'])
const PREFIXE_MDM = 'la-formation-complete/pdf-maitrise-des-marches/pdf/maitrise-des-marches-2026/p'

// Même règle que src/lib/glossaire-pur.ts (plier) : sans accents, sans ponctuation.
const plier = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim()
const cles = s => { const p = plier(s); if (!p) return []; return p.length > 3 && p.endsWith('s') ? [p, p.slice(0, -1)] : [p] }
const propre = s => (typeof s === 'string' ? s.replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim() : '') || null

const termes = []
for (const f of fichiers) {
  const brut = JSON.parse(readFileSync(f, 'utf8'))
  for (const t of brut.termes ?? []) termes.push({ ...t, fichier: path.basename(f) })
}
termes.sort((a, b) => (PRIORITE[a.source] ?? 9) - (PRIORITE[b.source] ?? 9))

const pris = new Map() // clé pliée -> ligne
const lignes = []
const doublons = []
for (const t of termes) {
  const terme = propre(t.terme)
  const definition = propre(t.definition)
  if (!terme || !definition || !(t.source in PRIORITE)) { doublons.push({ terme: t.terme, decision: 'ignoré : terme, définition ou source manquant' }); continue }
  const synonymes = [...new Set((t.synonymes ?? []).map(propre).filter(Boolean))].filter(s => plier(s) !== plier(terme))
  const anglais = propre(t.anglais)
  const toutes = [terme, ...synonymes, ...(anglais ? [anglais] : [])].flatMap(cles)
  const deja = toutes.map(k => pris.get(k)).find(Boolean)
  if (deja) {
    // Ses synonymes libres rejoignent le terme déjà pris (jamais un nom pris ailleurs).
    for (const s of [terme, ...synonymes, ...(anglais ? [anglais] : [])]) {
      if (cles(s).some(k => pris.has(k))) continue
      deja.synonymes.push(s); for (const k of cles(s)) pris.set(k, deja)
    }
    doublons.push({ terme, source: t.source, decision: `déjà pris par « ${deja.terme} » (${deja.source})` })
    continue
  }
  const pages = [...new Set((t.pages ?? []).filter(n => Number.isInteger(n) && n > 0))].sort((a, b) => a - b)
  const ligne = {
    id: randomUUID(), terme, nomNormalise: terme.trim().toLowerCase(), synonymes, anglais, definition,
    explication: propre(t.explication), source: t.source, statut: VALIDE.has(t.source) ? 'valide' : 'propose',
    passages: pages.map(n => PREFIXE_MDM + n), origine: propre(t.origine),
  }
  lignes.push(ligne)
  for (const k of toutes) pris.set(k, ligne)
}

const prisma = new PrismaClient()
try {
  // Seules les pages qui existent dans academie_passages sont gardées.
  const existants = new Set((await prisma.$queryRaw`
    select id from public.academie_passages where id like ${PREFIXE_MDM + '%'}`).map(r => r.id))
  let pagesPerdues = 0
  for (const l of lignes) { const n = l.passages.length; l.passages = l.passages.filter(id => existants.has(id)); pagesPerdues += n - l.passages.length }

  const compte = {}
  for (const l of lignes) { const k = `${l.source}/${l.statut}`; compte[k] = (compte[k] ?? 0) + 1 }
  console.log(JSON.stringify({ essai, lignes: lignes.length, parSource: compte, doublons: doublons.length, avecPages: lignes.filter(l => l.passages.length).length, pagesPerdues }))

  if (!essai) {
    let inseres = 0
    for (const l of lignes) {
      inseres += await prisma.$executeRaw`
        insert into public."GlossaireTerme" (id, terme, "nomNormalise", synonymes, anglais, definition, explication, source, statut, passages, origine, "valideLe")
        values (${l.id}, ${l.terme}, ${l.nomNormalise}, ${l.synonymes}::text[], ${l.anglais}, ${l.definition}, ${l.explication},
                ${l.source}, ${l.statut}, ${l.passages}::text[], ${l.origine}, ${l.statut === 'valide' ? new Date() : null})
        on conflict ("nomNormalise") do nothing`
    }
    console.log(JSON.stringify({ inseres }))
  }
  const sortie = path.join(path.dirname(fichiers[0]), 'doublons-import.json')
  writeFileSync(sortie, JSON.stringify(doublons, null, 2))
  console.log('doublons ecrits dans', sortie)
} finally {
  await prisma.$disconnect()
}
