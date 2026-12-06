#!/usr/bin/env node
// Genere src/lib/contenus-melanie.generated.ts a partir de docs/contenus-melanie/*.md
// (une fiche par PDF ou video de Melanie publie dans le groupe du Live Club).
// Usage : node scripts/generer-contenus-melanie.mjs [--verifier]
//   --verifier : n'ecrit rien, echoue si le fichier genere n'est pas a jour.
//
// Format d'une fiche :
//   ---
//   titre: Le titre
//   type: video | pdf
//   sujet: Core content by MELMOM | Macro Breaker strat | PDF
//   date: AAAA-MM-JJ
//   duree: 25 min          (video, facultatif)
//   pages: 36              (pdf, facultatif)
//   lien: https://t.me/c/<groupe>/<sujet>/<message>
//   mots: mot, mot, mot
//   source: video/24245.txt (texte complet, hors depot)
//   ---
//   ## Résumé
//   Un paragraphe.
//   ## Points clés
//   - [mm:ss] ou (p. N) un point, tel que Melanie le dit
//
// Refuse : tiret long, gras, champ manquant, resume de plus de 1 200 signes,
// plus de 15 points, un lien qui n'est pas t.me/c/.

import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const racine = join(dirname(fileURLToPath(import.meta.url)), '..')
const dossier = join(racine, 'docs', 'contenus-melanie')
const cible = join(racine, 'src', 'lib', 'contenus-melanie.generated.ts')
const verifier = process.argv.includes('--verifier')

const erreurs = []
const fiches = []
for (const nom of readdirSync(dossier).filter(f => f.endsWith('.md') && f !== 'README.md').sort()) {
  const brut = readFileSync(join(dossier, nom), 'utf8').replace(/\r\n/g, '\n')
  const m = brut.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!m) { erreurs.push(`${nom} : en-tete manquant`); continue }
  const tete = Object.fromEntries(m[1].split('\n').filter(Boolean).map(l => {
    const i = l.indexOf(':')
    return [l.slice(0, i).trim(), l.slice(i + 1).trim()]
  }))
  const corps = m[2]
  const resume = (corps.match(/## Résumé\n([\s\S]*?)(?=\n## |$)/)?.[1] ?? '').trim().replace(/\s*\n\s*/g, ' ')
  const points = (corps.match(/## Points clés\n([\s\S]*?)(?=\n## |$)/)?.[1] ?? '')
    .split('\n').map(l => l.trim()).filter(l => l.startsWith('- ')).map(l => l.slice(2).trim())
  for (const champ of ['titre', 'type', 'sujet', 'date', 'lien', 'mots', 'source']) {
    if (!tete[champ]) erreurs.push(`${nom} : champ ${champ} manquant`)
  }
  if (!['video', 'pdf'].includes(tete.type)) erreurs.push(`${nom} : type ${tete.type}`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tete.date ?? '')) erreurs.push(`${nom} : date ${tete.date}`)
  if (!/^https:\/\/t\.me\/c\/\d+\/\d+\/\d+$/.test(tete.lien ?? '')) erreurs.push(`${nom} : lien ${tete.lien}`)
  if (!resume) erreurs.push(`${nom} : resume vide`)
  if (resume.length > 1200) erreurs.push(`${nom} : resume de ${resume.length} signes (1 200 au plus)`)
  if (!points.length || points.length > 15) erreurs.push(`${nom} : ${points.length} points (1 a 15)`)
  if (/—/.test(brut)) erreurs.push(`${nom} : tiret long`)
  if (/\*\*/.test(brut)) erreurs.push(`${nom} : gras`)
  fiches.push({
    id: nom.replace(/\.md$/, ''),
    titre: tete.titre,
    type: tete.type,
    sujet: tete.sujet,
    date: tete.date,
    ...(tete.duree ? { duree: tete.duree } : {}),
    ...(tete.pages ? { pages: Number(tete.pages) } : {}),
    lien: tete.lien,
    mots: (tete.mots ?? '').split(',').map(s => s.trim()).filter(Boolean),
    resume,
    points,
  })
}
if (erreurs.length) {
  console.error(erreurs.join('\n'))
  process.exit(1)
}

const sortie = `// GENERE par scripts/generer-contenus-melanie.mjs depuis docs/contenus-melanie/*.md : ne pas modifier a la main.
// Module pur, lu par src/lib/contenus-melanie-pur.ts (outil contenus_melanie du bot du Live Club).

export type ContenuMelanie = {
  id: string
  titre: string
  type: 'video' | 'pdf'
  sujet: string
  date: string
  duree?: string
  pages?: number
  lien: string
  mots: string[]
  resume: string
  points: string[]
}

export const CONTENUS_MELANIE: readonly ContenuMelanie[] = ${JSON.stringify(fiches, null, 2)}
`
if (verifier) {
  const actuel = existsSync(cible) ? readFileSync(cible, 'utf8') : ''
  if (actuel !== sortie) { console.error('contenus-melanie.generated.ts pas a jour : relancer sans --verifier'); process.exit(1) }
  console.log(`ok : ${fiches.length} fiches, fichier genere a jour`)
} else {
  writeFileSync(cible, sortie)
  console.log(`${fiches.length} fiches ecrites dans src/lib/contenus-melanie.generated.ts`)
}
