// Essai reel de rapprocher_liste (11/12) : l'outil de l'agent appele directement, en LECTURE SEULE, sur une liste
// d'emails tiree de la base (les emails principaux des desabonnes du Live Club), comme si Melanie les avait colles.
// Compare au rapprochement de la population (memes personnes, par leur fiche) : un ecart = un defaut de la voie
// « liste d'emails ». N'affiche que des decomptes et des confiances, jamais un nom, un email ni un pseudo.
//
//   node --env-file=.env.local scripts/essai-rapprocher-liste.mjs [--fonds] [--max 300]
import './resoudre-ts.mjs'

const fonds = process.argv.includes('--fonds')
const iMax = process.argv.indexOf('--max')
const max = iMax > 0 ? Number(process.argv[iMax + 1]) : 300

const { prisma } = await import('../src/lib/db.ts')
const { rapprocher } = await import('../src/lib/rapprochement-liste.ts')
const { lireEntreeListe } = await import('../src/lib/rapprochement-liste-pur.ts')

const VIVANT = `('active','past_due','unpaid','trialing','paused')`
const lignes = await prisma.$queryRawUnsafe(`
  select m.membre_id::text as id, min(e.email_principal) as email
  from public.cockpit_membres m
  join public.cockpit_abonnements a on a.membre_id = m.membre_id and a.offre_id = 'live-club'
  left join public.cockpit_membres_etat e on e.membre_id = m.membre_id
  group by m.membre_id
  having bool_or(a.statut in ${VIVANT}) = false
  order by 1`)
const avecEmail = lignes.filter((l) => l.email)
console.log(`desabonnes : ${lignes.length} fiches, ${avecEmail.length} avec un email principal`)

const decompte = (res) => res.reduce((acc, r) => { acc[r.confiance] = (acc[r.confiance] ?? 0) + 1; return acc }, {})
const voies = (res) => res.reduce((acc, r) => { if (r.voie) acc[r.voie] = (acc[r.voie] ?? 0) + 1; return acc }, {})

// 1. La liste d'emails, par paquets de `max` (MAX_LISTE = 300), comme l'agent la recevrait.
const resListe = []
const paires = []
let t0 = Date.now()
for (let i = 0; i < avecEmail.length; i += max) {
  const paquet = avecEmail.slice(i, i + max)
  const lu = lireEntreeListe({ personnes: paquet.map((l) => l.email) })
  if ('erreur' in lu) { console.log('entree refusee :', lu.erreur); continue }
  const r = await rapprocher(lu, { fonds })
  let tete = {}
  try { tete = JSON.parse(r.texte) } catch { tete = { statut: 'texte non JSON' } }
  console.log(`paquet ${i / max + 1} : ${paquet.length} emails, ${r.resultats.length} lignes, statut ${tete.statut ?? '?'}, complet ${tete.complet}, texte ${r.texte.length} car., tableau ${r.tableau?.length ?? 0} car.`)
  if (tete.phrase) console.log('  phrase (decomptes) :', String(tete.phrase).replace(/[^\s\d:,;.()a-zàâçéèêëîïôûùüÿœ'-]/gi, '?').slice(0, 400))
  r.resultats.forEach((x) => resListe.push(x))
  paires.push({ paquet, resultats: r.resultats })
}
console.log(`LISTE D'EMAILS (${resListe.length} lignes, ${Date.now() - t0} ms, fonds ${fonds}) :`, decompte(resListe), 'voies', voies(resListe))

// 2. La population, page par page, comme reference.
t0 = Date.now()
const resPop = []
for (let page = 1; page < 20; page++) {
  const lu = lireEntreeListe({ population: 'desabonnes_live_club', page })
  const r = await rapprocher(lu, { fonds })
  resPop.push(...r.resultats)
  let tete = {}
  try { tete = JSON.parse(r.texte) } catch {}
  const p = tete.page
  console.log(`  population page ${page} : ${r.resultats.length} lignes, forme de page ${p ? JSON.stringify(p).replace(/[^\w{}":,. ]/g, '').slice(0, 120) : 'absente'}`)
  const pages = typeof p === 'object' && p ? Number(p.pages) : typeof p === 'string' ? Number((p.match(/sur (\d+)/) ?? [])[1]) : NaN
  if (!r.resultats.length || !(pages > page)) break
}
console.log(`POPULATION (${resPop.length} lignes, ${Date.now() - t0} ms) :`, decompte(resPop), 'voies', voies(resPop))

// 3. Ecarts par fiche. Les resultats de la liste portent-ils la cle de la fiche ? (sinon : par ordre d'entree)
// Jamais la cle elle-meme a l'ecran (une cle de liste peut etre l'email) : seulement sa forme.
const forme = (c) => (!c ? 'vide' : c.startsWith('membre:') ? 'membre' : c.includes('@') ? 'email' : c.split(':')[0].replace(/[^a-z_]/g, '').slice(0, 12) || 'autre')
const prefixes = (res) => res.map((x) => forme(String(x.cle ?? ''))).reduce((a, c) => { a[c] = (a[c] ?? 0) + 1; return a }, {})
console.log('cles liste :', prefixes(resListe), 'cles population :', prefixes(resPop))
const popParCle = new Map(resPop.map((x) => [String(x.cle ?? ''), x]))
let memes = 0
const ecarts = {}
for (const { paquet, resultats } of paires) {
  // Correspondance par l'ordre d'entree si la liste rend une ligne par entree, sinon on s'arrete au decompte.
  if (resultats.length !== paquet.length) { console.log('ordre non garanti : comparaison par fiche impossible pour ce paquet'); continue }
  const parEntree = new Map()
  for (const x of resultats) {
    for (const k of [x.personne, x.cle, String(x.cle ?? '').replace(/^[a-z_]+:/, '')]) if (k) parEntree.set(String(k).toLowerCase(), x)
  }
  for (const l of paquet) {
    const x = parEntree.get(l.email.toLowerCase())
    const p = popParCle.get(`membre:${l.id}`)
    if (!x) { ecarts['ligne de liste introuvable par l entree'] = (ecarts['ligne de liste introuvable par l entree'] ?? 0) + 1; continue }
    if (!p) { ecarts['absent de la population'] = (ecarts['absent de la population'] ?? 0) + 1; continue }
    if (p.confiance === x.confiance && (p.telegram ?? null) === (x.telegram ?? null)) memes++
    else { const k = `population ${p.confiance}${p.telegram ? '+tg' : ''} / liste ${x.confiance}${x.telegram ? '+tg' : ''}`; ecarts[k] = (ecarts[k] ?? 0) + 1 }
  }
}
console.log(`meme confiance et meme nom Telegram : ${memes} ; ecarts :`, ecarts)

// 4. Le tableau joint : combien de lignes sur combien (la fin du tableau dit « N lignes de plus »).
for (const { resultats } of paires) void resultats
{
  const lu = lireEntreeListe({ personnes: avecEmail.slice(0, max).map((l) => l.email) })
  const r = await rapprocher(lu, { fonds })
  const t = r.tableau ?? ''
  const l = t.split('\n')
  console.log(`tableau : ${l.length - 2} lignes de donnees affichees, derniere ligne = ${/de plus/.test(l[l.length - 1]) ? l[l.length - 1].replace(/[^\d a-zàéè:.]/gi, '') : 'fin du tableau'}`)
}

// 5. Variantes d'une liste collee a la main : majuscules, espaces, doublons, bruit, noms seuls.
{
  const emails = avecEmail.slice(0, 60).map((l) => l.email)
  const sales = [...emails.slice(0, 20).map((e) => `  ${e.toUpperCase()} `), ...emails.slice(20, 40).map((e) => `<${e}>`), ...emails.slice(40, 60).map((e) => `${e};`), emails[0], 'n/a', '-']
  const lu = lireEntreeListe({ personnes: sales })
  if ('erreur' in lu) console.log('variante salie refusee :', lu.erreur)
  else {
    const r = await rapprocher(lu, { fonds })
    console.log(`VARIANTE SALIE (${sales.length} entrees, ${lu.personnes.length} gardees, ${lu.doublons} doublons) :`, decompte(r.resultats))
    const ref = decompte(resListe.filter((x) => emails.map((e) => e.toLowerCase()).includes(String(x.cle ?? '').replace(/^[a-z_]+:/, '').toLowerCase())))
    console.log('  reference des 60 memes emails propres :', ref)
  }
  const noms = await prisma.$queryRawUnsafe(`
    select trim(coalesce(min(prenom),'') || ' ' || coalesce(min(nom),'')) as n from public.cockpit_membres
    where membre_id::text = any($1::text[]) group by membre_id`, avecEmail.slice(0, 60).map((l) => l.id))
  const luN = lireEntreeListe({ personnes: noms.map((x) => x.n).filter((n) => n.length > 2) })
  if (!('erreur' in luN)) {
    const r = await rapprocher(luN, { fonds })
    console.log(`NOMS SEULS (${luN.personnes.length} noms des memes fiches) :`, decompte(r.resultats))
  }
}
await prisma.$disconnect()
