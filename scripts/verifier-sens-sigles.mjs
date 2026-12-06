// Verification HORS LIGNE (04/12/2026) du sens des sigles : la logique pure
// (src/lib/sens-sigles-pur.ts), la migration en fichier, la tolerance a la table
// absente et le branchement des ecrans. Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const S = await import('../src/lib/sens-sigles-pur.ts')
const G = await import('../src/lib/glossaire-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

// Un petit glossaire a la forme du vrai (termes valides) : comme en prod, les
// vrais sigles sont ecrits en CAPITALES dans synonymes, les mots ordinaires avec
// une seule majuscule (Long, Bull, Macro).
const terme = (id, nom, synonymes = [], anglais = null, definition = 'Definition de ' + nom + '. Suite.') =>
  ({ id, terme: nom, nomNormalise: nom.toLowerCase(), synonymes, anglais, definition, explication: null, nbPages: 0 })
const GLOSSAIRE = [
  terme('ob', 'Order block', ['OB', 'bloc d ordre'], 'Order block'),
  terme('pp', 'Point de pression', ['PP']),
  terme('ms', 'Market shift', ['MS']),
  terme('smt', 'Divergence', ['SMT', 'SMT divergence']),
  terme('m1', 'Macro (fenetre horaire)', ['Macro', 'Macros']),
  terme('m2', 'Macroeconomie', ['Macro', 'Eco']),
  terme('fvg', 'Fair value gap', ['FVG', 'Imbalance']),
  terme('long', 'Position acheteuse', ['Long']),
  terme('bull', 'Haussier', ['Bull'], 'Bullish'),
  terme('atr', 'ATR', []),
]
const termesDuNom = nom => G.trouverTermes(nom, GLOSSAIRE)

bloc('sigle reconnu ou pas : « PP » et « fvg » oui ; « Order block », « lundi », « long », « bull » non', () => {
  assert.equal(S.sigleEcrit('PP'), true)
  assert.equal(S.sigleEcrit('H4'), true)
  assert.equal(S.sigleEcrit('Long'), false)
  assert.equal(S.sigleEcrit('Macro'), false)
  assert.equal(S.sigleEcrit('123'), false)
  assert.equal(S.sigleEcrit('SMT divergence'), false)
  assert.deepEqual(S.sensDuSigle('PP', GLOSSAIRE).map(t => t.id), ['pp'])
  assert.deepEqual(S.sensDuSigle('pp', GLOSSAIRE).map(t => t.id), ['pp'], 'casse ignoree')
  assert.deepEqual(S.sensDuSigle('fvg', GLOSSAIRE).map(t => t.id), ['fvg'], 'fvg en minuscules : oui (regle a)')
  assert.deepEqual(S.sensDuSigle('Order block', GLOSSAIRE), [], 'nom du terme, un seul sens')
  assert.deepEqual(S.sensDuSigle('lundi', GLOSSAIRE), [], 'rien au glossaire')
  assert.deepEqual(S.sensDuSigle('long', GLOSSAIRE), [], 'mot ordinaire (Long) : pas de question')
  assert.deepEqual(S.sensDuSigle('bull', GLOSSAIRE), [], 'mot ordinaire (Bull) : pas de question')
  assert.deepEqual(S.sensDuSigle('BB', GLOSSAIRE), [], 'sigle inconnu du glossaire : pas de question')
  assert.deepEqual(S.sensDuSigle('atr', GLOSSAIRE), [], 'nom du terme lui-meme, sans synonyme : pas de question')
  const b = S.affichageSens({ nom: 'long', termesDuNom: termesDuNom('long'), reponse: null, tablePresente: true })
  assert.equal(b.mode, 'normal')
})

bloc('un mot a deux sens au glossaire (« macro », regle b) : les deux proposes', () => {
  assert.equal(S.sigleEcrit('Macro'), false, 'la regle a ne joue pas pour macro')
  assert.deepEqual(S.sensDuSigle('Macro', GLOSSAIRE).map(t => t.id).sort(), ['m1', 'm2'])
  const sens = S.sensDuSigle('macro', GLOSSAIRE)
  assert.deepEqual(sens.map(t => t.id).sort(), ['m1', 'm2'])
  const a = S.affichageSens({ nom: 'macro', termesDuNom: termesDuNom('macro'), reponse: null, tablePresente: true })
  assert.equal(a.mode, 'question')
  assert.equal(a.termes.length, 2)
})

bloc('pas de reponse : question, la carte d avant dessous ; pas un sigle : carte normale', () => {
  const a = S.affichageSens({ nom: 'PP', termesDuNom: termesDuNom('PP'), reponse: null, tablePresente: true })
  assert.equal(a.mode, 'question')
  assert.deepEqual(a.termes.map(t => t.id), ['pp'])
  const b = S.affichageSens({ nom: 'Order block', termesDuNom: termesDuNom('Order block'), reponse: null, tablePresente: true })
  assert.equal(b.mode, 'normal')
  assert.deepEqual(b.termes.map(t => t.id), ['ob'])
})

bloc('reponse glossaire : ce sens seul ; terme disparu : on redemande', () => {
  const a = S.affichageSens({ nom: 'macro', termesDuNom: termesDuNom('macro'), reponse: { termeId: 'm2', sensLibre: null }, tablePresente: true })
  assert.equal(a.mode, 'choisi')
  assert.equal(a.terme.id, 'm2')
  const b = S.affichageSens({ nom: 'PP', termesDuNom: termesDuNom('PP'), reponse: { termeId: 'retire', sensLibre: null }, tablePresente: true })
  assert.equal(b.mode, 'question')
})

bloc('reponse « Autre chose » : son texte, plus de definition de l Academie', () => {
  const a = S.affichageSens({ nom: 'PP', termesDuNom: termesDuNom('PP'), reponse: { termeId: null, sensLibre: 'Pivot point' }, tablePresente: true })
  assert.equal(a.mode, 'libre')
  assert.equal(a.texte, 'Pivot point')
  assert.ok(!('terme' in a))
})

bloc('reponse recue par l API : terme propose ou texte nettoye, le reste refuse', () => {
  const ids = ['pp']
  assert.deepEqual(S.lireReponse({ termeId: 'pp' }, ids), { termeId: 'pp', sensLibre: null })
  assert.equal(S.lireReponse({ termeId: 'ob' }, ids), null, 'un terme non propose est refuse')
  assert.deepEqual(S.lireReponse({ sensLibre: '  pivot   point — journalier ' }, ids), { termeId: null, sensLibre: 'pivot point, journalier' })
  assert.equal(S.lireReponse({ sensLibre: '   ' }, ids), null)
  assert.equal(S.lireReponse(null, ids), null)
  assert.equal(S.lireReponse('pp', ids), null)
  assert.equal(S.nettoyerSensLibre('x'.repeat(200)).length, S.SENS_LIBRE_MAX)
})

bloc('deux membres, meme sigle, deux reponses : chacun la sienne', () => {
  // La reponse est lue par (userId, tagId) : chaque membre a son Tag et sa ligne.
  const reponses = new Map([
    ['u1:tagA', { termeId: 'pp', sensLibre: null }],
    ['u2:tagB', { termeId: null, sensLibre: 'Pivot point' }],
  ])
  const vue = (u, tag) => S.affichageSens({ nom: 'PP', termesDuNom: termesDuNom('PP'), reponse: reponses.get(u + ':' + tag) ?? null, tablePresente: true })
  assert.equal(vue('u1', 'tagA').mode, 'choisi')
  assert.equal(vue('u2', 'tagB').mode, 'libre')
  assert.equal(vue('u3', 'tagC').mode, 'question')
  const serveur = lire('src/lib/sens-sigles-serveur.ts')
  assert.match(serveur, /where "userId" = \$\{userId\} and "tagId" = \$\{tagId\}/, 'lecture bornee au membre et au tag')
  assert.match(lire('prisma/migrations-manual/2026-12-04-tag-sens.sql'), /"TagSens"\("userId", "tagId"\)/, 'unique (userId, tagId)')
  const route = lire('src/app/api/tags/[tagId]/sens/route.ts')
  assert.match(route, /where: \{ id: tagId, userId \}/, 'le tag doit etre au membre')
})

bloc('equipe : sens libres regroupes par sigle et par texte, membres distincts, aucun userId', () => {
  const r = S.regrouperSensLibres([
    { nom: 'PP', sensLibre: 'Pivot point', userId: 'u1' },
    { nom: 'pp', sensLibre: 'pivot  point', userId: 'u2' },
    { nom: 'PP', sensLibre: 'Pivot point', userId: 'u2' },
    { nom: 'PP', sensLibre: 'Previous price', userId: 'u3' },
    { nom: 'BB', sensLibre: 'Bollinger Bands', userId: 'u1' },
    { nom: 'OR', sensLibre: null, userId: 'u4' },
  ])
  assert.deepEqual(r, [
    { sigle: 'PP', membres: 3, sens: [{ texte: 'Pivot point', membres: 2 }, { texte: 'Previous price', membres: 1 }] },
    { sigle: 'BB', membres: 1, sens: [{ texte: 'Bollinger Bands', membres: 1 }] },
  ])
  assert.ok(!JSON.stringify(r).includes('u1'))
})

bloc('absence de table : reconnue, la question ne s affiche pas, rien ne jette', () => {
  assert.equal(S.estTableTagSensAbsente({ code: 'P2021' }), true)
  assert.equal(S.estTableTagSensAbsente({ code: 'P2010', message: 'relation "TagSens" does not exist' }), true)
  assert.equal(S.estTableTagSensAbsente({ message: 'Code: `42P01`. TagSens' }), true)
  assert.equal(S.estTableTagSensAbsente({ message: 'relation "TradeConcept" does not exist' }), false)
  assert.equal(S.estTableTagSensAbsente(new Error('timeout')), false)
  assert.equal(S.estTableTagSensAbsente(null), false)
  const a = S.affichageSens({ nom: 'PP', termesDuNom: termesDuNom('PP'), reponse: null, tablePresente: false })
  assert.equal(a.mode, 'normal', 'table absente : la carte d avant, sans question')
  const serveur = lire('src/lib/sens-sigles-serveur.ts')
  assert.equal((serveur.match(/catch \(err\)/g) ?? []).length, 4, 'les 4 acces attrapent l erreur')
  assert.match(serveur, /return \{ tablePresente: false, reponse: null \}/)
  assert.match(serveur, /return null/)
})

bloc('migration en fichier : additive, idempotente, fermee, cascade', () => {
  const sql = lire('prisma/migrations-manual/2026-12-04-tag-sens.sql')
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "TagSens"/)
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS "TagSens_userId_tagId_key"/)
  assert.match(sql, /REFERENCES "Tag"\("id"\) ON DELETE CASCADE/)
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/)
  assert.match(sql, /REVOKE ALL ON TABLE "TagSens" FROM anon, authenticated/)
  assert.match(sql, /NOTIFY pgrst/)
  assert.doesNotMatch(sql, /DROP|CREATE POLICY/i)
  const schema = lire('prisma/schema.prisma')
  assert.match(schema, /model TagSens \{/)
  assert.match(schema, /sens\s+TagSens\[\]/)
})

bloc('ecrans branches : fiche du concept, carte, equipe', () => {
  const page = lire('src/app/concepts/[tagId]/page.tsx')
  assert.match(page, /lireSens\(userId, tag\.id\)/)
  assert.match(page, /sensSigle:/)
  assert.match(lire('src/components/ConceptStudy.tsx'), /sens=\{donnees\.sensSigle\}/)
  const carte = lire('src/components/CarteGlossaire.tsx')
  assert.match(carte, /c’est :/)
  assert.match(carte, /Autre chose/)
  assert.match(carte, /Qu’est-ce que ça veut dire pour toi \?/)
  assert.match(carte, /Pour toi : /)
  assert.doesNotMatch(carte, /—/, 'pas de tiret cadratin')
  assert.match(lire('src/app/glossaire/valider/page.tsx'), /sensLibresDeclares\(\)/)
  assert.match(lire('src/components/GlossaireEquipe.tsx'), /Sens déclarés par les membres/)
  assert.equal(S.ligneDeDefinition('Zone de prix. Deuxieme phrase.'), 'Zone de prix.')
  assert.ok(S.ligneDeDefinition('mot '.repeat(60)).length <= 110)
})

console.log(`${n} blocs ok`)
