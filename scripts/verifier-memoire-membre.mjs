// Memoire commune du compte AOK (accueil par dialogue de Pilotage, lot 2,
// 04/12/2026) : la route /api/memoire. Fonctions pures (app connue, corps d'un
// PUT, bornes, plan de remplacement, lecture d'une ligne), puis lecture du code
// de la route (Bearer, CORS, bornage au userId et a l'app, DELETE limite a
// l'app) et du schema et de la migration (table fermee). Aucune base, aucun
// reseau.
// node scripts/verifier-memoire-membre.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const M = await import('../src/lib/memoire-membre-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')

const fait = (cle, valeur, libelle = 'Libelle') => ({ cle, libelle, valeur })
const corps = (faits, extra = {}) => ({ app: 'pilotage', source: 'accueil', faits, ...extra })

bloc('app : pilotage connue, le reste refuse', () => {
  assert.equal(M.lireApp('pilotage'), 'pilotage')
  assert.equal(M.lireApp('cockpit'), null)
  assert.equal(M.lireApp(null), null)
  assert.equal(M.lireApp(''), null)
})

bloc('corps : forme valide, nombres et textes, libelle nettoye, liste vide permise', () => {
  const r = M.lireCorps(corps([fait('revenuMensuel', 3000, ' Revenu mensuel '), fait('objectifVie', 'Partir au Japon')]))
  assert.equal(r.ok, true)
  assert.deepEqual(r.corps, {
    app: 'pilotage',
    source: 'accueil',
    faits: [fait('revenuMensuel', 3000, 'Revenu mensuel'), fait('objectifVie', 'Partir au Japon')],
  })
  assert.equal(M.lireCorps(corps([], { source: 'profil' })).ok, true)
})

bloc('corps : refus lisibles (app, source, liste, cle, doublon, libelle, valeur)', () => {
  assert.equal(M.lireCorps(null).ok, false)
  assert.equal(M.lireCorps([]).ok, false)
  assert.equal(M.lireCorps(corps([], { app: 'autre' })).ok, false)
  assert.equal(M.lireCorps(corps([], { source: 'conversation' })).ok, false)
  assert.equal(M.lireCorps({ app: 'pilotage', source: 'accueil', faits: {} }).ok, false)
  assert.equal(M.lireCorps(corps([fait('1cle', 1)])).ok, false)
  assert.equal(M.lireCorps(corps([fait('a b', 1)])).ok, false)
  assert.equal(M.lireCorps(corps([fait('x', 1), fait('x', 2)])).ok, false)
  assert.equal(M.lireCorps(corps([fait('x', 1, '  ')])).ok, false)
  assert.equal(M.lireCorps(corps([fait('x', 1, 'a'.repeat(M.MAX_LIBELLE + 1))])).ok, false)
  assert.equal(M.lireCorps(corps([fait('x', Number.NaN)])).ok, false)
  assert.equal(M.lireCorps(corps([fait('x', Infinity)])).ok, false)
  assert.equal(M.lireCorps(corps([fait('x', null)])).ok, false)
  assert.equal(M.lireCorps(corps([fait('x', { a: 1 })])).ok, false)
  assert.equal(M.lireCorps(corps([fait('x', 'a'.repeat(M.MAX_TEXTE + 1))])).ok, false)
})

bloc('bornes : 40 faits passent, 41 = 413 ; plus de 16 Ko = 413', () => {
  const quarante = Array.from({ length: M.MAX_FAITS }, (_, i) => fait(`f${i}`, i))
  assert.equal(M.MAX_FAITS, 40)
  assert.equal(M.lireCorps(corps(quarante)).ok, true)
  const trop = M.lireCorps(corps([...quarante, fait('f40', 40)]))
  assert.deepEqual([trop.ok, trop.statut], [false, 413])
  const lourd = M.lireCorps(corps(Array.from({ length: 40 }, (_, i) => fait(`f${i}`, 'é'.repeat(450)))))
  assert.deepEqual([lourd.ok, lourd.statut], [false, 413])
  assert.equal(M.TAILLE_MAX_OCTETS, 16 * 1024)
})

bloc('plan : les cles absentes partent, les nouvelles et les changees s ecrivent, les identiques restent', () => {
  const date = new Date('2026-12-01T10:00:00Z')
  const garde = (cle, valeur, libelle = 'Libelle') => ({ cle, valeur: { libelle, valeur }, source: 'profil', majLe: date })
  const gardes = [garde('a', 1), garde('b', 2), garde('c', 'x'), garde('d', 4, 'Ancien libelle')]
  const recus = [fait('a', 1), fait('b', 3), fait('d', 4, 'Nouveau libelle'), fait('e', 'neuf')]
  const plan = M.planRemplacement(gardes, recus)
  assert.deepEqual(plan.aSupprimer, ['c'])
  assert.deepEqual(plan.aEcrire.map(f => f.cle), ['b', 'd', 'e'])
  assert.deepEqual(M.planRemplacement(gardes, []).aSupprimer, ['a', 'b', 'c', 'd'])
  assert.deepEqual(M.planRemplacement([], recus).aEcrire.length, 4)
  assert.deepEqual(M.valeurEnBase(fait('a', 1, 'Revenu')), { libelle: 'Revenu', valeur: 1 })
})

bloc('lecture d une ligne : date ISO, ligne illisible tue', () => {
  const majLe = new Date('2026-12-04T09:00:00Z')
  assert.deepEqual(M.faitLu({ cle: 'a', valeur: { libelle: 'Revenu', valeur: 3000 }, source: 'accueil', majLe }), {
    cle: 'a', libelle: 'Revenu', valeur: 3000, source: 'accueil', majLe: '2026-12-04T09:00:00.000Z',
  })
  assert.equal(M.faitLu({ cle: 'a', valeur: null, source: 'accueil', majLe }), null)
  assert.equal(M.faitLu({ cle: 'a', valeur: { valeur: 1 }, source: 'accueil', majLe }), null)
  assert.equal(M.faitLu({ cle: 'a', valeur: { libelle: 'x', valeur: [1] }, source: 'accueil', majLe }), null)
})

bloc('route : Bearer, CORS GET/PUT/DELETE, borne au userId ET a l app, DELETE sur l app seule', () => {
  const r = lire('../src/app/api/memoire/route.ts')
  assert.match(r, /getUserId\(req\)/)
  assert.match(r, /'GET, PUT, DELETE, OPTIONS'/)
  assert.equal((r.match(/status: 401/g) ?? []).length, 3)
  assert.match(r, /status: 413/)
  assert.match(r, /lireApp\(req\.nextUrl\.searchParams\.get\('app'\)\)/)
  assert.match(r, /memoireMembre\.deleteMany\(\{ where: \{ userId, app \} \}\)/)
  assert.match(r, /\$transaction/)
  assert.doesNotMatch(r, /auth\.admin|deleteUser|supportThread|SupportThread/)
  const wheres = [...r.matchAll(/memoireMembre\.(\w+)\(\{\s*where: \{ ([^}]*\}?)/g)]
  assert.ok(wheres.length >= 4)
  for (const m of wheres) {
    if (m[1] === 'upsert') assert.match(m[2], /userId_app_cle: \{ userId, app, cle/)
    else assert.match(m[2], /^userId, app\b/, m[1])
  }
})

bloc('schema et migration : un fait par ligne (userId, app, cle), table fermee (RLS + revoke), sans point-virgule en commentaire', () => {
  const schema = lire('../prisma/schema.prisma')
  assert.match(schema, /model MemoireMembre \{[^}]*userId\s+String[^}]*app\s+String[^}]*cle\s+String[^}]*valeur\s+Json[^}]*source\s+String[^}]*majLe\s+DateTime[^}]*creeLe\s+DateTime[^}]*@@unique\(\[userId, app, cle\]\)/s)
  const sql = lire('../prisma/migrations-manual/20261204090000_memoire_membre.sql')
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "MemoireMembre"/)
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS "MemoireMembre_userId_app_cle_key"\s+ON "MemoireMembre"\("userId", "app", "cle"\)/)
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/)
  assert.match(sql, /REVOKE ALL ON TABLE "MemoireMembre" FROM anon, authenticated/)
  assert.match(sql, /NOTIFY pgrst, 'reload schema'/)
  for (const ligne of sql.split('\n')) if (ligne.trim().startsWith('--')) assert.doesNotMatch(ligne, /;/, ligne)
  assert.doesNotMatch(sql, /'[^'\n]*;[^'\n]*'/)
  assert.doesNotMatch(sql, /CREATE POLICY/)
})

console.log(`\n${n} blocs verts`)
