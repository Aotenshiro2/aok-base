#!/usr/bin/env node
// Genere src/lib/contenus-melanie.generated.ts a partir de docs/contenus-melanie/*.md
// (une fiche par PDF ou video de Melanie publie dans le groupe du Live Club),
// de docs/contenus-adrien/*.md (les replays d'Adrien, YesIndeed, depuis le 06/12)
// et de la table des sujets docs/sujets/sujets.md (les renvois entre contenus).
// Usage : node scripts/generer-contenus-melanie.mjs [--verifier]
//   --verifier : n'ecrit rien, echoue si le fichier genere n'est pas a jour.
//
// Format d'une fiche :
//   ---
//   titre: Le titre
//   type: video | pdf
//   sujet: Core content by MELMOM | Macro Breaker strat | Explication charts. | PDF | Replay
//   date: AAAA-MM-JJ
//   duree: 25 min          (video, facultatif)
//   pages: 36              (pdf, facultatif)
//   lien: https://t.me/c/<groupe>/<sujet>/<message>
//   mots: mot, mot, mot
//   source: video/24245.txt (texte complet, hors depot)
//   auteur: brice          (facultatif : melanie par defaut dans contenus-melanie,
//                           adrien dans contenus-adrien ; brice pour le cours
//                           Maitrise des marches financiers publie par Melanie)
//   ---
//   ## Résumé
//   Un paragraphe.
//   ## Points clés
//   - [mm:ss] ou (p. N) un point, tel que l'auteur le dit
//
// Refuse : tiret long, gras, champ manquant, resume de plus de 1 200 signes,
// plus de 15 points, un lien qui n'est pas t.me/c/.
//
// La table des sujets (docs/sujets/sujets.md) : un bloc par sujet,
//   ## Order block
//   mots: order block, OB, bloc de contrat
//   sources: 45, 52-4, 26716          (ids de fiches, la plus complete d'abord)
//   academie: <module>/<lecon> | Titre de la lecon | Titre du module   (0 a 3 lignes)
//   note: deux sources qui different, dit sans trancher   (facultatif)
// Refuse : une source qui n'est pas une fiche, un sujet sans source, une ligne inconnue.

import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const racine = join(dirname(fileURLToPath(import.meta.url)), '..')
const DOSSIERS = [['contenus-melanie', 'melanie'], ['contenus-adrien', 'adrien']]
const AUTEURS = ['melanie', 'adrien', 'brice']
const fichierSujets = join(racine, 'docs', 'sujets', 'sujets.md')
const cible = join(racine, 'src', 'lib', 'contenus-melanie.generated.ts')
const verifier = process.argv.includes('--verifier')

const erreurs = []
const fiches = []
const aLire = DOSSIERS.flatMap(([d, auteur]) => {
  const dossier = join(racine, 'docs', d)
  return existsSync(dossier)
    ? readdirSync(dossier).filter(f => f.endsWith('.md') && f !== 'README.md').sort().map(nom => ({ dossier, nom, auteur }))
    : []
})
for (const { dossier, nom, auteur: auteurDossier } of aLire) {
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
  const auteur = tete.auteur || auteurDossier
  if (!AUTEURS.includes(auteur)) erreurs.push(`${nom} : auteur ${auteur}`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tete.date ?? '')) erreurs.push(`${nom} : date ${tete.date}`)
  if (!/^https:\/\/t\.me\/c\/\d+\/\d+\/\d+$/.test(tete.lien ?? '')) erreurs.push(`${nom} : lien ${tete.lien}`)
  if (!resume) erreurs.push(`${nom} : resume vide`)
  if (resume.length > 1200) erreurs.push(`${nom} : resume de ${resume.length} signes (1 200 au plus)`)
  if (!points.length || points.length > 15) erreurs.push(`${nom} : ${points.length} points (1 a 15)`)
  if (/—/.test(brut)) erreurs.push(`${nom} : tiret long`)
  if (/\*\*/.test(brut)) erreurs.push(`${nom} : gras`)
  fiches.push({
    id: nom.replace(/\.md$/, ''),
    auteur,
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
const ids = new Set(fiches.map(f => f.id))
if (ids.size !== fiches.length) erreurs.push('deux fiches ont le meme id')

const sujets = []
if (existsSync(fichierSujets)) {
  const brut = readFileSync(fichierSujets, 'utf8').replace(/\r\n/g, '\n')
  if (/—/.test(brut)) erreurs.push('sujets.md : tiret long')
  if (/\*\*/.test(brut)) erreurs.push('sujets.md : gras')
  for (const bloc of brut.split(/\n## /).slice(1)) {
    const [nom, ...lignes] = bloc.split('\n').map(l => l.trim())
    const s = { nom, mots: [], sources: [], academie: [] }
    for (const l of lignes.filter(Boolean)) {
      const i = l.indexOf(':')
      const cle = i > 0 ? l.slice(0, i).trim() : ''
      const val = l.slice(i + 1).trim()
      if (cle === 'mots') s.mots = val.split(',').map(x => x.trim()).filter(Boolean)
      else if (cle === 'sources') s.sources = val.split(',').map(x => x.trim()).filter(Boolean)
      else if (cle === 'note') s.note = val
      else if (cle === 'academie') {
        const [chemin, titre, module] = val.split('|').map(x => x.trim())
        const [mod, lecon] = (chemin ?? '').split('/')
        if (!mod || !lecon || !titre || !module) erreurs.push(`sujets.md, ${nom} : ligne academie illisible (${val})`)
        else s.academie.push({ titre, module, lien: `https://aoknowledge.com/academie/${encodeURIComponent(mod)}/${encodeURIComponent(lecon)}` })
      } else erreurs.push(`sujets.md, ${nom} : ligne inconnue (${l})`)
    }
    if (!s.mots.length) erreurs.push(`sujets.md, ${nom} : pas de mots`)
    if (!s.sources.length) erreurs.push(`sujets.md, ${nom} : pas de source`)
    for (const id of s.sources) if (!ids.has(id)) erreurs.push(`sujets.md, ${nom} : la source ${id} n'est pas une fiche`)
    if (s.academie.length > 3) erreurs.push(`sujets.md, ${nom} : ${s.academie.length} lecons (3 au plus)`)
    if (!s.academie.length) delete s.academie
    sujets.push(s)
  }
}

if (erreurs.length) {
  console.error(erreurs.join('\n'))
  process.exit(1)
}

const sortie = `// GENERE par scripts/generer-contenus-melanie.mjs depuis docs/contenus-melanie/*.md,
// docs/contenus-adrien/*.md et docs/sujets/sujets.md : ne pas modifier a la main.
// Module pur, lu par src/lib/contenus-melanie-pur.ts (outil contenus_melanie du bot du Live Club).

export type AuteurContenu = 'melanie' | 'adrien' | 'brice'

export type ContenuMelanie = {
  id: string
  auteur: AuteurContenu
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

/** Un sujet traite a plusieurs endroits (docs/sujets/sujets.md) : ses fiches, ses lecons de l'academie, une note si deux sources different. */
export type SujetContenus = {
  nom: string
  mots: string[]
  sources: string[]
  academie?: { titre: string; module: string; lien: string }[]
  note?: string
}

export const CONTENUS_MELANIE: readonly ContenuMelanie[] = ${JSON.stringify(fiches, null, 2)}

export const SUJETS_CONTENUS: readonly SujetContenus[] = ${JSON.stringify(sujets, null, 2)}
`
if (verifier) {
  const actuel = existsSync(cible) ? readFileSync(cible, 'utf8') : ''
  if (actuel !== sortie) { console.error('contenus-melanie.generated.ts pas a jour : relancer sans --verifier'); process.exit(1) }
  console.log(`ok : ${fiches.length} fiches, ${sujets.length} sujets, fichier genere a jour`)
} else {
  writeFileSync(cible, sortie)
  console.log(`${fiches.length} fiches et ${sujets.length} sujets ecrits dans src/lib/contenus-melanie.generated.ts`)
}
