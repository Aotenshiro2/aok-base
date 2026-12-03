// « Ton profil te suit » (Pilotage, 03/12/2026) : la sauvegarde de Pilotage sur
// le compte AOK. Lecture du corps d'un PUT (forme, cles aok-*, date, 1 Mo),
// decision « le plus recent gagne », puis lecture du code de la route (Bearer,
// CORS, bornage au userId, 409 / 413, DELETE limite a la sauvegarde) et de la
// migration (table fermee). Aucune base, aucun reseau.
// node scripts/verifier-pilotage-sauvegarde.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const S = await import('../src/lib/pilotage-sauvegarde-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')
const MAINTENANT = new Date('2026-12-03T12:00:00.000Z')

bloc('corps : forme valide, cles aok-* et valeurs texte seulement', () => {
  const r = S.lireCorps({ donnees: { 'aok-profil': '{"a":1}', 'aok-trades': '[]' }, majLe: '2026-12-03T11:59:00.000Z' }, MAINTENANT)
  assert.equal(r.ok, true)
  assert.equal(r.corps.majLe.toISOString(), '2026-12-03T11:59:00.000Z')
  assert.equal(r.corps.tailleOctets, S.tailleJson({ 'aok-profil': '{"a":1}', 'aok-trades': '[]' }))
  assert.equal(S.lireCorps(null, MAINTENANT).ok, false)
  assert.equal(S.lireCorps({ donnees: [], majLe: MAINTENANT.toISOString() }, MAINTENANT).ok, false)
  assert.equal(S.lireCorps({ donnees: { autre: 'x' }, majLe: MAINTENANT.toISOString() }, MAINTENANT).ok, false)
  assert.equal(S.lireCorps({ donnees: { 'aok-x': 3 }, majLe: MAINTENANT.toISOString() }, MAINTENANT).ok, false)
  assert.equal(S.lireCorps({ donnees: {}, majLe: 'pas une date' }, MAINTENANT).ok, false)
  assert.equal(S.lireCorps({ donnees: {} }, MAINTENANT).ok, false)
})

bloc('corps : majLe plus de 5 min dans le futur refuse, 4 min accepte', () => {
  assert.equal(S.lireCorps({ donnees: {}, majLe: '2026-12-03T12:06:00.000Z' }, MAINTENANT).ok, false)
  assert.equal(S.lireCorps({ donnees: {}, majLe: '2026-12-03T12:04:00.000Z' }, MAINTENANT).ok, true)
})

bloc('taille : 1 Mo passe, au-dela 413 ; mesuree en octets UTF-8', () => {
  const enveloppe = S.tailleJson({ 'aok-x': '' })
  const pile = 'a'.repeat(S.TAILLE_MAX_OCTETS - enveloppe)
  const ok = S.lireCorps({ donnees: { 'aok-x': pile }, majLe: MAINTENANT.toISOString() }, MAINTENANT)
  assert.equal(ok.ok, true)
  assert.equal(ok.corps.tailleOctets, S.TAILLE_MAX_OCTETS)
  const trop = S.lireCorps({ donnees: { 'aok-x': pile + 'a' }, majLe: MAINTENANT.toISOString() }, MAINTENANT)
  assert.deepEqual([trop.ok, trop.statut], [false, 413])
  assert.equal(S.tailleJson('é'), 4) // "é" : 2 guillemets + 2 octets
})

bloc('le plus recent gagne : rien en base = ecrire, plus ancien = conflit, egal ou plus recent = ecrire', () => {
  const t = iso => new Date(iso)
  assert.equal(S.decisionEcriture(null, t('2026-12-01T00:00:00Z')), 'ecrire')
  assert.equal(S.decisionEcriture(t('2026-12-02T00:00:00Z'), t('2026-12-01T00:00:00Z')), 'conflit')
  assert.equal(S.decisionEcriture(t('2026-12-02T00:00:00Z'), t('2026-12-02T00:00:00Z')), 'ecrire')
  assert.equal(S.decisionEcriture(t('2026-12-02T00:00:00Z'), t('2026-12-03T00:00:00Z')), 'ecrire')
})

bloc('route : Bearer, CORS GET/PUT/DELETE, borne au userId, 409 avec le bloc serveur, DELETE sur la sauvegarde seule', () => {
  const r = lire('../src/app/api/pilotage/sauvegarde/route.ts')
  assert.match(r, /getUserId\(req\)/)
  assert.match(r, /'GET, PUT, DELETE, OPTIONS'/)
  assert.equal((r.match(/status: 401/g) ?? []).length, 3)
  assert.match(r, /status: 409/)
  assert.match(r, /status: 413/)
  assert.match(r, /pilotageSauvegarde\.deleteMany\(\{ where: \{ userId \} \}\)/)
  assert.doesNotMatch(r, /auth\.admin|deleteUser/)
  for (const m of r.matchAll(/pilotageSauvegarde\.(\w+)\(\{\s*where: \{ ([^}]*) \}/g)) assert.equal(m[2].trim(), 'userId', m[1])
})

bloc('schema et migration : une ligne par membre, table fermee (RLS + revoke)', () => {
  const schema = lire('../prisma/schema.prisma')
  assert.match(schema, /model PilotageSauvegarde \{[^}]*userId\s+String\s+@unique[^}]*donnees\s+Json[^}]*majLe\s+DateTime/s)
  const sql = lire('../prisma/migrations-manual/20261203120000_pilotage_sauvegarde.sql')
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "PilotageSauvegarde"/)
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS "PilotageSauvegarde_userId_key"/)
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/)
  assert.match(sql, /REVOKE ALL ON TABLE "PilotageSauvegarde" FROM anon, authenticated/)
})

console.log(`\n${n} blocs verts`)
