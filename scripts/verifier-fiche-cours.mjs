// Verification HORS LIGNE (05/12/2026) de la fiche de cours cachee : la logique
// pure (src/lib/academie/fiche-pur.ts), la migration en fichier et le
// branchement des deux routes. Donnees fictives, aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const F = await import('../src/lib/academie/fiche-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const L1 = '11111111-1111-4111-8111-111111111111'
const L2 = '22222222-2222-4222-8222-222222222222'
const FICHE = '33333333-3333-4333-8333-333333333333'
const catalogue = {
  modules: [{ id: 'm1', slug: 'bases' }, { id: 'm2', slug: 'avance' }],
  lecons: [{ id: L1, moduleId: 'm1', slug: 'intro' }, { id: L2, moduleId: 'm2', slug: 'intro' }],
}
const q = s => new URLSearchParams(s)
const ORIGINE = 'https://journal.aoknowledge.com'
const ligne = (o = {}) => ({
  id: FICHE, lecon_id: L1, titre: 'Fiche', statut: 'brouillon', maj_le: new Date('2026-12-05T10:00:00Z'),
  contenu: '# Fiche\n\n![Le graphique](fiches/' + L1 + '/graphique.webp)\n\n![ailleurs](autre.png)',
  images: [{ cle: `fiches/${L1}/graphique.webp`, alt: 'Le graphique' }],
  ...o,
})

bloc('demande : leconId valide, slugs, rien d utilisable', () => {
  assert.deepEqual(F.lireDemandeFiche(q(`module=bases&lecon=intro`)), { leconId: null, module: 'bases', lecon: 'intro' })
  assert.equal(F.lireDemandeFiche(q(`leconId=${L2}`)).leconId, L2)
  assert.equal(F.lireDemandeFiche(q(`leconId=pas-un-uuid`)), null)
  assert.equal(F.lireDemandeFiche(q(`module=bases`)), null)
  assert.equal(F.lireDemandeFiche(q(`module=Bases!&lecon=intro`)), null)
})

bloc('leconId prioritaire sur les slugs', () => {
  const d = F.lireDemandeFiche(q(`module=bases&lecon=intro&leconId=${L2}`))
  assert.equal(F.choisirLecon(d, catalogue), L2)
  assert.equal(F.besoinDuCatalogue(d), false)
  const d2 = F.lireDemandeFiche(q(`module=bases&lecon=intro&leconId=xx`))
  assert.equal(F.choisirLecon(d2, catalogue), L1, 'leconId invalide : les slugs')
  assert.equal(F.choisirLecon(F.lireDemandeFiche(q('module=avance&lecon=intro')), catalogue), L2, 'meme slug de lecon, autre module')
  assert.equal(F.choisirLecon(F.lireDemandeFiche(q('module=inconnu&lecon=intro')), catalogue), null)
})

bloc('204 sans acces identique a 204 sans fiche (et lecon introuvable)', () => {
  const sansAcces = F.issueFiche({ leconOuverte: false, fiche: ligne(), quotaOk: true, origine: ORIGINE })
  const sansFiche = F.issueFiche({ leconOuverte: true, fiche: null, quotaOk: true, origine: ORIGINE })
  const introuvable = F.issueFiche({ leconOuverte: false, fiche: null, quotaOk: null, origine: ORIGINE })
  assert.deepEqual(sansAcces, { status: 204 })
  assert.deepEqual(sansAcces, sansFiche)
  assert.deepEqual(sansAcces, introuvable)
  assert.equal(F.leconServable(null), false)
  assert.equal(F.leconServable({ statut: 'brouillon', moduleStatut: 'publie' }), false)
  assert.equal(F.leconServable({ statut: 'publie', moduleStatut: 'a_venir' }), false)
  assert.equal(F.leconServable({ statut: 'publie', moduleStatut: 'publie' }), true)
})

bloc('quota : 429 { refus: quota } seulement quand une fiche se servirait', () => {
  assert.deepEqual(F.issueFiche({ leconOuverte: true, fiche: ligne(), quotaOk: false, origine: ORIGINE }), { status: 429, corps: { refus: 'quota' } })
  assert.equal(F.issueFiche({ leconOuverte: false, fiche: ligne(), quotaOk: false, origine: ORIGINE }).status, 204)
})

bloc('200 : forme exacte, brouillon servi avec son statut', () => {
  const r = F.issueFiche({ leconOuverte: true, fiche: ligne(), quotaOk: true, origine: ORIGINE })
  assert.equal(r.status, 200)
  const f = r.corps.fiche
  assert.deepEqual(Object.keys(f).sort(), ['contenu', 'id', 'images', 'leconId', 'majLe', 'statut', 'titre'])
  assert.equal(f.statut, 'brouillon')
  assert.equal(f.leconId, L1)
  assert.equal(f.majLe, '2026-12-05T10:00:00.000Z')
  assert.equal(F.ficheServie(ligne({ statut: 'relue' }), ORIGINE).statut, 'relue')
  assert.equal(F.ficheServie(ligne({ statut: 'bizarre' }), ORIGINE).statut, 'brouillon')
})

bloc('url en https absolu (images et contenu), jamais http', () => {
  const f = F.ficheServie(ligne(), ORIGINE)
  assert.equal(f.images.length, 1)
  for (const i of f.images) assert.ok(F.estHttpsAbsolue(i.url), i.url)
  assert.equal(f.images[0].url, `${ORIGINE}/api/academie/fiche/image?id=${FICHE}&cle=${encodeURIComponent(`fiches/${L1}/graphique.webp`)}`)
  assert.ok(f.contenu.includes(`![Le graphique](${f.images[0].url})`), 'contenu reecrit')
  assert.ok(f.contenu.includes('![ailleurs](autre.png)'), 'une cible hors liste reste telle quelle')
  // L'origine : https seulement en prod, defaut journal.aoknowledge.com.
  assert.equal(F.origineImages({}), ORIGINE)
  assert.equal(F.origineImages({ FICHE_ORIGINE_PUBLIQUE: 'http://evil.com', NODE_ENV: 'production' }), ORIGINE)
  assert.equal(F.origineImages({ FICHE_ORIGINE_PUBLIQUE: 'http://localhost:3000', NODE_ENV: 'production' }), ORIGINE)
  assert.equal(F.origineImages({ FICHE_ORIGINE_PUBLIQUE: 'http://localhost:3000', NODE_ENV: 'development' }), 'http://localhost:3000')
  assert.equal(F.origineImages({ FICHE_ORIGINE_PUBLIQUE: 'https://preview.example.app/', NODE_ENV: 'production' }), 'https://preview.example.app')
  assert.equal(F.estHttpsAbsolue('http://journal.aoknowledge.com/x'), false)
  assert.equal(F.estHttpsAbsolue('/api/academie/fiche/image'), false)
  assert.equal(F.estHttpsAbsolue('data:image/png;base64,AAA'), false)
})

bloc('cle hors liste refusee, cles dangereuses refusees', () => {
  const imgs = ligne().images
  assert.equal(F.cleAutorisee(imgs, `fiches/${L1}/graphique.webp`), true)
  assert.equal(F.cleAutorisee(imgs, `fiches/${L1}/autre.webp`), false)
  assert.equal(F.cleAutorisee(imgs, `fiches/${L1}/../secret.webp`), false)
  assert.equal(F.cleAutorisee([{ cle: '../x.png' }], '../x.png'), false)
  assert.equal(F.cleAutorisee([{ cle: 'a.pdf' }], 'a.pdf'), false)
  assert.equal(F.cleAutorisee('pas une liste', 'a.png'), false)
  assert.equal(F.typeImage('a/b.WEBP'), 'image/webp')
  assert.equal(F.typeImage('a/b.jpg'), 'image/jpeg')
  assert.equal(F.typeImage('a/b.svg'), null)
  assert.deepEqual(F.imagesPropres([{ cle: 'a.png', alt: 3 }, { cle: 'a.png' }, null, { cle: '/x.png' }]), [{ cle: 'a.png', alt: '' }])
})

bloc('table absente reconnue (42P01, 42703, P2021), le reste non', () => {
  assert.equal(F.estTableAbsente({ code: 'P2021' }), true)
  assert.equal(F.estTableAbsente({ meta: { code: '42P01' } }), true)
  assert.equal(F.estTableAbsente(new Error('Raw query failed. Code: `42703`. Message: column "statut" does not exist')), true)
  assert.equal(F.estTableAbsente(new Error('relation "public.academie_fiches" does not exist')), true)
  assert.equal(F.estTableAbsente({ code: 'P2002' }), false)
  assert.equal(F.estTableAbsente(new Error('timeout')), false)
  assert.equal(F.estTableAbsente(null), false)
})

bloc('CORS : le Carnet seulement, GET et X-Extension-Source', () => {
  const c = F.corsFiche('chrome-extension://phajegonlmgnjkkfdooedoddnmgpheic')
  assert.equal(c['Access-Control-Allow-Methods'], 'GET, OPTIONS')
  assert.match(c['Access-Control-Allow-Headers'], /X-Extension-Source/)
  assert.deepEqual(F.corsFiche('https://evil.example'), {})
  assert.deepEqual(F.corsFiche(null), {})
  // Memes identifiants que connexion-adresse-pur.ts.
  const cx = lire('src/lib/connexion-adresse-pur.ts')
  for (const id of ['phajegonlmgnjkkfdooedoddnmgpheic', 'klggbgjkojkcblgodajdjhhineocchbe']) assert.ok(cx.includes(id))
})

bloc('depot : en-tete « id Académie », titre, liens d images reecrits', () => {
  const md = [
    '---', `id Académie : ${L1.toUpperCase()}`, '---', '', '## pas ce titre', '# Le vrai titre', '',
    '![Graphique 1](captures/Écran 1.png)', '![Graphique 1 encore](captures/Écran 1.png)', '![g2](./g2.png "titre")',
    '![web](https://exemple.com/a.png)', '![data](data:image/png;base64,AA)', '![abs](/racine.png)',
  ].join('\n')
  assert.equal(F.lireIdAcademie(md), L1)
  assert.equal(F.lireIdAcademie('**id Académie** : `' + L2 + '`'), L2)
  assert.equal(F.lireIdAcademie('id Academie: ' + L2), L2)
  assert.equal(F.lireIdAcademie('pas d id'), null)
  assert.equal(F.titreDuMarkdown(md), 'Le vrai titre')
  assert.equal(F.titreDuMarkdown('## seulement'), null)
  // Les liens a chevrons ne contiennent pas d'espace dans ce cas : le chemin « Écran 1.png » n'est pas un lien Markdown valide sans chevrons.
  const md2 = '![A](captures/ecran-1.png)\n![B](./g2.png "t")\n![C](captures/ecran-1.png)\n![web](https://x.y/a.png)\n![d](data:image/png;base64,AA)\n![abs](/r.png)\n![C2](autre/ecran-1.png)'
  const rel = F.imagesRelatives(md2)
  assert.deepEqual(rel.map(r => r.chemin), ['captures/ecran-1.png', './g2.png', 'autre/ecran-1.png'])
  const cles = F.clesDesImages(L1, rel.map(r => r.chemin))
  assert.equal(cles.get('captures/ecran-1.png'), `fiches/${L1}/ecran-1.webp`)
  assert.equal(cles.get('autre/ecran-1.png'), `fiches/${L1}/ecran-1-2.webp`, 'nom deja pris')
  assert.equal(cles.get('./g2.png'), `fiches/${L1}/g2.webp`)
  const out = F.reecrireLiensImages(md2, cles)
  assert.ok(out.includes(`![A](fiches/${L1}/ecran-1.webp)`))
  assert.ok(out.includes(`![B](fiches/${L1}/g2.webp "t")`))
  assert.ok(out.includes('![web](https://x.y/a.png)'))
  assert.ok(out.includes('![abs](/r.png)'))
  for (const c of cles.values()) assert.ok(F.cleValide(c), c)
  assert.equal(F.nomPropre('Écran Été 1.PNG'), 'ecran-ete-1')
  // Aller-retour : le contenu depose, servi, pointe sur les url https.
  const servie = F.ficheServie(ligne({ contenu: out, images: rel.map(r => ({ cle: cles.get(r.chemin), alt: r.alt })) }), ORIGINE)
  assert.equal(servie.images.length, 3)
  assert.ok(!servie.contenu.includes('](fiches/'), 'plus aucune cle brute dans le contenu servi')
})

bloc('migration en fichier : additive, RLS fermee, notify, pas de point-virgule en commentaire', () => {
  const sql = lire('prisma/migrations-manual/20261205120000_academie_fiches.sql')
  assert.match(sql, /create table if not exists public\.academie_fiches/)
  assert.match(sql, /lecon_id\s+uuid not null unique references public\.academie_lecons/)
  assert.match(sql, /enable row level security/)
  assert.match(sql, /revoke all on table public\.academie_fiches from anon, authenticated/)
  assert.doesNotMatch(sql, /create policy/i)
  assert.match(sql, /notify pgrst/)
  assert.doesNotMatch(sql, /\bdrop\b|\bdelete\s+from\b|\btruncate\b/i)
  for (const l of sql.split('\n')) if (l.trim().startsWith('--')) assert.ok(!l.includes(';'), l)
})

bloc('partie test retenue tant que le verdict n est pas valide (choix A)', () => {
  const k = `fiches/${L1}/test.webp`
  const g = `fiches/${L1}/graphique.webp`
  const md = ['# Fiche', '', "## Ce qu'il faut retenir", 'Retenir.', '', '## Ce que le test a montré', 'Chiffres.', `![courbe](${k})`, '### Detail', 'Encore.', '', '## Ce que tu en fais', 'Agir.'].join('\n')
  const l = ligne({ contenu: md, images: [{ cle: g, alt: 'g' }, { cle: k, alt: 'courbe' }] })
  for (const v of [false, null, undefined]) {
    const r = F.ligneVisible({ ...l, verdict_valide: v })
    assert.doesNotMatch(r.contenu, /test a montr|Chiffres|Detail|Encore/)
    assert.match(r.contenu, /Retenir\.\n\n## Ce que tu en fais\nAgir\./)
    assert.deepEqual(F.imagesPropres(r.images).map(i => i.cle), [g])
    assert.equal(F.cleAutorisee(r.images, k), false, 'image de la partie test plus servie')
    assert.equal(F.ficheServie(r, ORIGINE).images.length, 1)
  }
  const ok = F.ligneVisible({ ...l, verdict_valide: true })
  assert.equal(ok.contenu, md)
  assert.equal(F.cleAutorisee(ok.images, k), true)
  const sans = ligne()
  assert.equal(F.ligneVisible(sans), sans, 'sans partie test : inchangee')
  assert.ok(F.sansPartieTest('## Ce que les tests ont montre\nx').retire)
  assert.match(lire('src/lib/academie/fiche.ts'), /ligneVisible\(lignes\[0\]\)[\s\S]*ligneVisible\(lignes\[0\]\)/)
  assert.match(lire('prisma/migrations-manual/20261205120000_academie_fiches.sql'), /verdict_valide boolean not null default false/)
  assert.match(lire('scripts/ecrire-fiche-cours.mjs'), /academie_fiches\.verdict_valide or excluded\.verdict_valide/)
})

bloc('branchement des routes', () => {
  const r = lire('src/app/api/academie/fiche/route.ts')
  assert.match(r, /export function OPTIONS/)
  assert.match(r, /export async function GET/)
  assert.match(r, /verifierBudget/)
  assert.match(r, /compterFicheServie/)
  assert.ok(r.indexOf('verifierBudget') < r.indexOf('compterFicheServie('), 'quota verifie avant de compter')
  const i = lire('src/app/api/academie/fiche/image/route.ts')
  assert.match(i, /cleAutorisee/)
  assert.match(i, /ouvertureLecon/)
  assert.doesNotMatch(i, /verifierBudget|compterFicheServie/, 'l image ne compte pas')
})

console.log(`\n${n} blocs ok`)
