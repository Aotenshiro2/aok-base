// Pilotage : imports non reconnus confies a l'equipe et file d'attente
// (04/12/2026). Les regles pures (partage-imports-pur.ts) et le bornage des
// routes et du serveur, lus dans le source. Aucune base, aucun reseau.
// node scripts/verifier-partage-imports.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const P = await import('../src/lib/partage-imports-pur.ts')
const SP = await import('../src/lib/besoins/signaux-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')

bloc('corps du partage : tout facultatif, valeurs fermees, doublons retires', () => {
  assert.deepEqual(P.lireCorpsPartage(undefined), { nature: null, attente: [], precision: null })
  assert.deepEqual(P.lireCorpsPartage({}), { nature: null, attente: [], precision: null })
  assert.deepEqual(P.lireCorpsPartage({ nature: 'releve', attente: ['journal', 'comptes', 'journal'], precision: '  Export de NinjaTrader  ' }),
    { nature: 'releve', attente: ['journal', 'comptes'], precision: 'Export de NinjaTrader' })
  assert.ok('erreur' in P.lireCorpsPartage({ nature: 'autre' }))
  assert.ok('erreur' in P.lireCorpsPartage({ attente: ['journal', 'tout'] }))
  assert.ok('erreur' in P.lireCorpsPartage({ attente: 'journal' }))
  assert.ok('erreur' in P.lireCorpsPartage([]))
  assert.equal(P.lireCorpsPartage({ precision: '   ' }).precision, null)
})

bloc('precision : 280 caracteres au plus, aucun caractere de controle', () => {
  assert.equal(P.lireCorpsPartage({ precision: 'é'.repeat(280) }).precision.length, 280)
  assert.ok('erreur' in P.lireCorpsPartage({ precision: 'a'.repeat(281) }))
  assert.ok('erreur' in P.lireCorpsPartage({ precision: 'ligne\nautre' }))
  assert.ok('erreur' in P.lireCorpsPartage({ precision: `x${String.fromCharCode(0)}` }))
  assert.ok('erreur' in P.lireCorpsPartage({ precision: `x${String.fromCharCode(0x7f)}` }))
  assert.ok('erreur' in P.lireCorpsPartage({ precision: 12 }))
})

bloc('reglage : un booleen', () => {
  assert.deepEqual(P.lireCorpsReglage({ toujours: true }), { toujours: true })
  assert.deepEqual(P.lireCorpsReglage({ toujours: false }), { toujours: false })
  assert.ok('erreur' in P.lireCorpsReglage({ toujours: 'oui' }))
  assert.ok('erreur' in P.lireCorpsReglage(null))
})

bloc('accord de 90 jours ; fichier non reconnu comme Pilotage', () => {
  const t = new Date('2026-12-04T10:00:00Z')
  assert.equal(P.finDePartage(t).toISOString(), '2027-03-04T10:00:00.000Z')
  assert.equal(P.estNonReconnu({ type: 'autre' }), true)
  assert.equal(P.estNonReconnu({ type: 'illisible' }), true)
  assert.equal(P.estNonReconnu({ type: 'illisible', compteLu: { plateforme: 'ninjatrader' } }), false)
  assert.equal(P.estNonReconnu({ type: 'trades' }), false)
  assert.equal(P.estNonReconnu(null), false)
})

bloc('carte : nom, extension, reponses, jamais le contenu ; une demande par document', () => {
  assert.equal(P.extensionDuNom('Releve Mars.PDF'), 'pdf')
  assert.equal(P.extensionDuNom('export'), '')
  const t = P.texteDemandePartage({ documentId: 'abc', nom: 'export.xls', nature: 'trades', attente: ['journal'], precision: 'Rithmic', auto: false })
  assert.match(t, /export\.xls \(\.xls\)/)
  assert.match(t, /C'est : ses trades/)
  assert.match(t, /voir ses trades dans le journal/)
  assert.match(t, /Son mot : Rithmic/)
  assert.match(t, /Document : abc/)
  const auto = P.texteDemandePartage({ documentId: 'abc', nom: 'x', nature: null, attente: [], precision: null, auto: true })
  assert.match(auto, /toujours confier/)
  assert.match(auto, /pas dit/)
  assert.doesNotMatch(auto, /Son mot/)
  assert.equal(P.empreinteDemandePartage('abc'), 'partage-import:abc')
  const d = SP.SIGNAUX['pilotage.import_confie']
  assert.equal(d.apps, 'serveur')
  assert.equal(d.titre, 'Pilotage : imports non reconnus confiés')
})

bloc('mail : objet, lien vers Mes documents, nom echappe', () => {
  const m = P.mailFichierLu('a<b>.csv')
  assert.equal(m.objet, 'Ton fichier se lit maintenant')
  assert.match(m.texte, /https:\/\/pilotage\.aoknowledge\.com\/documents/)
  assert.match(m.html, /a&lt;b&gt;\.csv/)
  assert.doesNotMatch(m.html, /a<b>/)
})

bloc('routes membre : session, document du membre seulement', () => {
  const lib = lire('../src/lib/partage-imports.ts')
  assert.match(lib, /where d\."id" = \$\{documentId\} and d\."userId" = \$\{userId\}/)
  assert.match(lib, /delete from "PartageImport" where "documentId" = \$\{documentId\} and "userId" = \$\{userId\}/)
  for (const r of ['garder/route.ts', '[id]/partage/route.ts', 'partage/reglage/route.ts']) {
    const s = lire(`../src/app/api/pilotage/documents/${r}`)
    assert.match(s, /getUserId\(req\)/, r)
    assert.match(s, /status: 401/, r)
  }
  const garder = lire('../src/app/api/pilotage/documents/garder/route.ts')
  assert.match(garder, /lecture: null, file: enFile \? 'attente' : null/)
  assert.doesNotMatch(garder, /lireParIA|quotaDuMembre/)
})

bloc('equipe : cockpit_allowlist, accord actif, ouverture tracee avant le lien d une heure', () => {
  for (const r of ['imports-confies/route.ts', 'imports-confies/[id]/ouvrir/route.ts']) {
    assert.match(lire(`../src/app/api/cockpit/besoins/${r}`), /gardeCockpit\(req/, r)
  }
  const lib = lire('../src/lib/partage-imports.ts')
  assert.match(lib, /p\."resoluLe" is null and p\."jusquAu" > now\(\)/)
  const i = lib.indexOf('insert into "PartageImportOuverture"')
  const j = lib.indexOf('lienSigneDuCoffre(l[0].chemin, DUREE_LIEN_EQUIPE_S)')
  assert.ok(i > 0 && j > i, 'trace avant le lien')
  assert.equal(P.DUREE_LIEN_EQUIPE_S, 3600)
})

bloc('passe de nuit : cron protege, bornee, compteur du membre, signal sinon confie', () => {
  const cron = lire('../src/app/api/cron/pilotage-documents/route.ts')
  assert.match(cron, /CRON_SECRET/)
  assert.match(cron, /timingSafeEqual/)
  assert.match(cron, /maxDuration = 300/)
  const v = JSON.parse(lire('../vercel.json'))
  assert.ok(v.crons.some(c => c.path === '/api/cron/pilotage-documents'))
  const lib = lire('../src/lib/partage-imports.ts')
  assert.match(lib, /if \(!etat \|\| !etat\.autorise\) return \{ epuise: true \}/)
  assert.match(lib, /orderBy: \{ createdAt: 'asc' \}/)
  assert.match(lib, /'pilotage\.import_releve_non_reconnu'/)
  assert.match(lib, /lireOriginal\(c\.userId, original, null\)/, 'confies relus sans IA')
  assert.match(lib, /delete from "PartageImport" where "jusquAu" <= now\(\)/)
})

bloc('migration : RLS, rien pour anon ni authenticated, cascade', () => {
  const m = lire('../prisma/migrations-manual/20261204200000_pilotage_partage_imports.sql')
  for (const t of ['PartageImport', 'PartageImportOuverture', 'PartageImportReglage']) {
    assert.match(m, new RegExp(`ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY`))
    assert.match(m, new RegExp(`REVOKE ALL ON TABLE "${t}" FROM anon, authenticated`))
  }
  assert.equal((m.match(/ON DELETE CASCADE/g) ?? []).length, 2)
  assert.doesNotMatch(m, /CREATE POLICY/i)
})

console.log(`\n${n} blocs verts`)
