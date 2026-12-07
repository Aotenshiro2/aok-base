// Verification HORS LIGNE (03/12/2026) des captures d'une fiche pattern
// (src/lib/pattern-captures-pur.ts) et de leur branchement : schema,
// migration manuelle, routes, page /patterns et PatternBoard.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const P = await import('../src/lib/pattern-captures-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const SB = 'https://abc.supabase.co'
const U = 'user-1'
const PREF = P.prefixeStockage(SB + '/', U)

bloc('prefixe de stockage du membre', () => {
  assert.equal(PREF, 'https://abc.supabase.co/storage/v1/object/public/extension-images/user-1/')
  assert.equal(P.prefixeStockage(SB, U), PREF)
})

bloc('normalisation : https seulement, sans doublon, ordre garde, 12 au plus', () => {
  assert.deepEqual(P.normaliserCaptures([' https://a.io/1.png ', 'https://a.io/2.png', 'https://a.io/1.png']),
    { ok: true, captures: ['https://a.io/1.png', 'https://a.io/2.png'] })
  assert.deepEqual(P.normaliserCaptures([]), { ok: true, captures: [] })
  assert.equal(P.normaliserCaptures('https://a.io/1.png').ok, false)
  assert.equal(P.normaliserCaptures(['http://a.io/1.png']).ok, false)
  assert.equal(P.normaliserCaptures(['data:image/png;base64,AAAA']).ok, false)
  assert.equal(P.normaliserCaptures(['javascript:alert(1)']).ok, false)
  assert.equal(P.normaliserCaptures([42]).ok, false)
  const douze = Array.from({ length: 12 }, (_, i) => `https://a.io/${i}.png`)
  assert.equal(P.normaliserCaptures(douze).ok, true)
  assert.equal(P.normaliserCaptures([...douze, 'https://a.io/x.png']).ok, false)
  // un doublon ne compte pas dans la limite
  assert.equal(P.normaliserCaptures([...douze, douze[0]]).ok, true)
})

bloc('appartenance : son stockage, ses notes, ou deja sur la fiche', () => {
  const ctx = { prefixe: PREF, capturesNotes: new Set(['https://tv.com/x.png']), dejaSurLaFiche: new Set(['https://old.io/a.png']) }
  assert.equal(P.estAuMembre(PREF + 'patterns/u.png', ctx), true)
  assert.equal(P.estAuMembre(PREF + 'images/n.jpg', ctx), true)
  assert.equal(P.estAuMembre('https://tv.com/x.png', ctx), true)
  assert.equal(P.estAuMembre('https://old.io/a.png', ctx), true)
  // stockage d'un autre membre, ou remontee de dossier : refuse
  assert.equal(P.estAuMembre(SB + '/storage/v1/object/public/extension-images/user-2/patterns/u.png', ctx), false)
  assert.equal(P.estAuMembre(SB + '/storage/v1/object/public/extension-images/user-1x/a.png', ctx), false)
  assert.equal(P.estAuMembre(PREF + '../user-2/a.png', ctx), false)
  assert.equal(P.estAuMembre('https://ailleurs.io/z.png', ctx), false)
  assert.deepEqual(P.capturesRefusees([PREF + 'a.png', 'https://ailleurs.io/z.png'], ctx), ['https://ailleurs.io/z.png'])
  assert.deepEqual(P.aChercherDansLesNotes([PREF + 'a.png', 'https://old.io/a.png', 'https://tv.com/x.png'], PREF, ctx.dejaSurLaFiche), ['https://tv.com/x.png'])
})

bloc('image envoyee : types image, 8 Mo au plus', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
  const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])
  const GIF = Buffer.from('GIF89a' + 'xxxx')
  const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')])
  const png = 'data:image/png;base64,' + PNG.toString('base64')
  const lu = P.lireDataUrlImage(png)
  assert.equal(lu.ok, true)
  assert.equal(lu.ext, 'png')
  assert.equal(lu.mime, 'image/png')
  assert.equal(P.lireDataUrlImage('data:image/jpeg;base64,' + JPG.toString('base64')).ext, 'jpg')
  assert.equal(P.lireDataUrlImage('data:image/gif;base64,' + GIF.toString('base64')).ext, 'gif')
  assert.equal(P.lireDataUrlImage('data:image/webp;base64,' + WEBP.toString('base64')).ext, 'webp')
  // (07/12, P12) le type vient des octets : un PNG annonce en jpeg est range en png
  const mal = P.lireDataUrlImage('data:image/jpeg;base64,' + PNG.toString('base64'))
  assert.equal(mal.mime, 'image/png'); assert.equal(mal.ext, 'png')
  // des octets qui ne sont pas une image (html, svg) annonces en png : refuses
  assert.equal(P.lireDataUrlImage('data:image/png;base64,' + Buffer.from('<html><script>x</script>').toString('base64')).statut, 415)
  assert.equal(P.lireDataUrlImage('data:image/png;base64,' + Buffer.from('abc').toString('base64')).statut, 415)
  assert.equal(P.typeParOctets(Buffer.from('<svg>')), null)
  // nom de fichier sur : dernier segment, caracteres surs, extension du type reel
  assert.equal(P.nomFichierSur('images/ab12.jpeg', 'jpg', 'r'), 'ab12.jpg')
  assert.equal(P.nomFichierSur('../../x/<b>.html', 'png', 'r'), 'b.png')
  assert.equal(P.nomFichierSur(undefined, 'gif', 'r'), 'r.gif')
  assert.equal(P.nomFichierSur('..', 'png', 'r'), 'r.png')
  assert.equal(P.lireDataUrlImage('data:image/svg+xml;base64,PHN2Zz4=').statut, 415)
  assert.equal(P.lireDataUrlImage('data:text/html;base64,PGI+').statut, 415)
  assert.equal(P.lireDataUrlImage('https://a.io/x.png').statut, 400)
  assert.equal(P.lireDataUrlImage(undefined).statut, 400)
  assert.equal(P.lireDataUrlImage('data:image/png;base64,').ok, false)
  const gros = 'data:image/png;base64,' + 'A'.repeat(Math.ceil(8_000_001 * 4 / 3) + 8)
  assert.equal(P.lireDataUrlImage(gros).statut, 413)
})

bloc('captures recentes : https, sans doublon, 24 au plus, ordre garde', () => {
  const blocs = [
    { id: '1', src: 'https://a.io/1.png' }, { id: '2', src: null }, { id: '3', src: 'data:image/png;base64,AA' },
    { id: '4', src: 'https://a.io/1.png' }, { id: '5', src: 'http://a.io/5.png' }, { id: '6', src: 'https://a.io/6.png' },
  ]
  assert.deepEqual(P.capturesRecentes(blocs).map(b => b.id), ['1', '6'])
  const beaucoup = Array.from({ length: 40 }, (_, i) => ({ id: String(i), src: `https://a.io/${i}.png` }))
  assert.equal(P.capturesRecentes(beaucoup).length, 24)
  assert.equal(P.capturesRecentes(beaucoup)[0].id, '0')
})

bloc('branchement : schema et migration additive', () => {
  assert.match(lire('prisma/schema.prisma'), /model Pattern \{[^}]*captures\s+String\[\] @default\(\[\]\)/)
  const sql = lire('prisma/migrations-manual/2026-12-03-pattern-captures.sql')
  assert.match(sql, /ALTER TABLE "Pattern" ADD COLUMN IF NOT EXISTS "captures" TEXT\[\] NOT NULL DEFAULT '\{\}'/)
  assert.doesNotMatch(sql, /DROP|DELETE|UPDATE /i)
})

bloc('branchement : PATCH passe par le module pur et refuse en 400', () => {
  const r = lire('src/app/api/patterns/route.ts')
  assert.match(r, /normaliserCaptures\(body\.captures\)/)
  assert.match(r, /capturesRefusees\(/)
  assert.match(r, /status: 400 \}\)\n\s+data\.captures = lue\.captures/)
  assert.match(r, /note: \{ userId, deletedAt: null \}/, 'ses notes non supprimees seulement')
})

bloc('branchement : envoi sous userId/patterns, cle service cote serveur, rien d ecrase', () => {
  const r = lire('src/app/api/patterns/capture/route.ts')
  assert.match(r, /supabase\.auth\.getUser\(\)/, 'authentification par cookie')
  assert.match(r, /lireDataUrlImage\(body\.imageDataUrl\)/)
  assert.match(r, /`\$\{user\.id\}\/patterns\/\$\{randomUUID\(\)\}\.\$\{image\.ext\}`/)
  assert.match(r, /from\('extension-images'\)/)
  assert.match(r, /upsert: false/)
  assert.doesNotMatch(r, /prisma/, 'l envoi ne touche aucune donnee')
  assert.doesNotMatch(r, /\.remove\(|\.delete/)
})

bloc('branchement : page en lecture seule, PatternBoard ne supprime aucun fichier', () => {
  const page = lire('src/app/patterns/page.tsx')
  assert.match(page, /capturesRecentes\(/)
  assert.match(page, /capturesNotes=\{captures\}/)
  assert.doesNotMatch(page, /prisma\.\w+\.(create|update|delete|upsert)/)
  const b = lire('src/components/PatternBoard.tsx')
  assert.match(b, /Depuis mes notes/)
  assert.match(b, /Une nouvelle/)
  assert.match(b, /onPaste=\{onPaste\}/)
  assert.match(b, /\/api\/patterns\/capture/)
  assert.doesNotMatch(b, /storage|\.remove\(/)
  assert.doesNotMatch(b, /— Captures|Captures —/, 'pas de tiret cadratin dans la section')
})

console.log(`${n} blocs ok`)
