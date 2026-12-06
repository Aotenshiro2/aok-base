// Verification HORS LIGNE (05/12/2026) du point du matin d'un compte du niveau animateur
// (src/lib/digest-animateur-pur.ts et le branchement de src/lib/digest-animateur.ts).
// Aucune base, aucun reseau. Node 22 supprime les types tout seul.
// Lancement (depuis la racine du journal) : node scripts/verifier-digest-animateur.mjs
// Sort en code 1 au premier ecart.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  composerDigestAnimateur, controlerDigest, entreesHistoriqueDigest, jourAvant, jourDeParis, lireMonMois, moisDuPoint,
  montantTexte, nomPropre, MAX_FILS_NOMMES, MARQUEUR_DIGEST_HISTORIQUE, TIRETS_LONGS,
} from '../src/lib/digest-animateur-pur.ts'

// Les tirets longs, par leur code : jamais tels quels dans ce fichier.
const CADRATIN = String.fromCharCode(0x2014)
const DEMI_CADRATIN = String.fromCharCode(0x2013)

const RACINE = fileURLToPath(new URL('..', import.meta.url))
const lire = (chemin) => readFileSync(join(RACINE, chemin), 'utf8')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }

const JOUR = '2026-12-06'
const VEILLE = '2026-12-05'
const PLEIN = {
  mois: '2026-12',
  lives: [{ offre: 'Live Club', lives: 3, jours: ['2026-12-02', '2026-12-04', '2026-12-05'], tarif: 75, du: 225 }],
  calendrier: [],
  affiliations: [
    { le: '2026-12-01', prenom: 'Paul', commission: 19.8, devise: 'eur', statut: 'a_verser', versee_le: null },
    { le: '2026-12-05', prenom: 'Lina', commission: 20.2, devise: 'eur', statut: 'a_verser', versee_le: null },
  ],
  du_lives: 225,
  du_affiliations: 40,
}
const FILS = [
  { ref: 'fil 1a2b3c4d', nom: 'Jean Dupont' },
  { ref: 'fil 5e6f7a8b', nom: null },
]
const plein = () => composerDigestAnimateur({ jour: JOUR, veille: VEILLE, monMois: lireMonMois(PLEIN), fils: FILS })

bloc('dates : veille, mois du point (le 1er dit le mois fini)', () => {
  assert.equal(jourAvant('2026-12-01'), '2026-11-30')
  assert.equal(jourAvant('2027-01-01'), '2026-12-31')
  assert.equal(moisDuPoint(jourAvant('2026-12-01')), '2026-11')
  assert.equal(moisDuPoint(jourAvant('2026-12-06')), '2026-12')
  assert.equal(jourDeParis(new Date('2026-12-06T07:00:00Z')), '2026-12-06')
  assert.equal(jourDeParis(new Date('2026-12-05T23:30:00Z')), '2026-12-06')
})

bloc('cas vide : rien du tout a dire, rien ne part', () => {
  assert.equal(composerDigestAnimateur({ jour: JOUR, veille: VEILLE, monMois: null, fils: [] }).texte, null)
  const vide = lireMonMois({ mois: '2026-12', lives: [], affiliations: [], du_lives: 0, du_affiliations: 0 })
  assert.equal(composerDigestAnimateur({ jour: JOUR, veille: VEILLE, monMois: vide, fils: [] }).texte, null)
  assert.equal(lireMonMois(null), null)
  assert.equal(lireMonMois({ mois: 'n importe' }), null)
  // Une reference de fil mal formee ne fait pas partir un point.
  assert.equal(composerDigestAnimateur({ jour: JOUR, veille: VEILLE, monMois: null, fils: [{ ref: 'xx', nom: 'A' }] }).texte, null)
})

bloc('cas plein : lives, gains, filleuls, support', () => {
  const { texte, montants } = plein()
  assert.ok(texte)
  assert.match(texte, /^Ton point du matin, dimanche 6 décembre\./)
  assert.match(texte, /Tes lives de décembre : 3 comptés, dont 1 hier\./)
  assert.match(texte, /Tes gains de décembre : 265 € \(lives 225 €, filleuls 40 €\)\./)
  assert.match(texte, /Tes filleuls de décembre : 2, dont 1 nouveau depuis hier\./)
  assert.match(texte, /Support : 2 fils attendent un humain\./)
  assert.match(texte, /^Jean Dupont, fil 1a2b3c4d$/m)
  assert.match(texte, /^Un membre, fil 5e6f7a8b$/m)
  assert.match(texte, /Pour répondre : « fil 1a2b3c4d : ta réponse »\./)
  assert.deepEqual(montants, [265, 225, 40])
  assert.deepEqual(controlerDigest(texte, montants), { ok: true })
  // Pas le prenom des filleuls (ils ont une commission a cote dans son espace).
  assert.doesNotMatch(texte, /Paul|Lina/)
})

bloc('blocs omis quand ils sont vides, gains d une seule source', () => {
  const lives = lireMonMois({ ...PLEIN, affiliations: [], du_affiliations: 0 })
  const t = composerDigestAnimateur({ jour: JOUR, veille: VEILLE, monMois: lives, fils: [] }).texte
  assert.match(t, /Tes gains de décembre : 225 €, pour tes lives\./)
  assert.doesNotMatch(t, /filleuls|Support/)
  const support = composerDigestAnimateur({ jour: JOUR, veille: VEILLE, monMois: null, fils: FILS.slice(0, 1) }).texte
  assert.match(support, /Support : 1 fil attend un humain\./)
  assert.doesNotMatch(support, /Tes /)
  assert.deepEqual(controlerDigest(support, []), { ok: true })
})

bloc('au-dela de MAX_FILS_NOMMES, un compte', () => {
  const beaucoup = Array.from({ length: MAX_FILS_NOMMES + 3 }, (_, i) => ({ ref: `fil ${(0x10000000 + i).toString(16)}`, nom: `Membre ${i}` }))
  const t = composerDigestAnimateur({ jour: JOUR, veille: VEILLE, monMois: null, fils: beaucoup }).texte
  assert.equal(t.split('\n').filter(l => /, fil [0-9a-f]{8}$/.test(l)).length, MAX_FILS_NOMMES)
  assert.match(t, /Et 3 autres dans l'écran Support\./)
  assert.deepEqual(controlerDigest(t, []), { ok: true })
})

bloc('aucun bloc de la societe, aucun tiret long, au plus un lien (aucun en pratique)', () => {
  const { texte } = plein()
  assert.doesNotMatch(texte, /Audience|Dû ce mois|^Argent/im)
  assert.doesNotMatch(texte, TIRETS_LONGS)
  assert.doesNotMatch(texte, /https?:\/\/|t\.me\//)
})

bloc('noms : sans chiffre ni montant a cote', () => {
  assert.equal(nomPropre('Jean 150 €'), 'Jean')
  assert.equal(nomPropre('https://exemple.test/x'), 'https exemple.test x')
  assert.equal(nomPropre('12345'), 'Un membre')
  assert.equal(nomPropre(null), 'Un membre')
  assert.equal(nomPropre('Alex | 🦁'), 'Alex')
  assert.equal(nomPropre('- Léa -'), 'Léa')
  assert.equal(nomPropre(`Zoé ${CADRATIN} Martin`), 'Zoé Martin')
  const t = composerDigestAnimateur({ jour: JOUR, veille: VEILLE, monMois: null, fils: [{ ref: 'fil 1a2b3c4d', nom: 'Marc 99 € 2024' }] }).texte
  for (const l of t.split('\n').filter(x => /, fil [0-9a-f]{8}$/.test(x))) {
    assert.doesNotMatch(l.replace(/fil [0-9a-f]{8}/, ''), /[\d€]/)
  }
  assert.deepEqual(controlerDigest(t, []), { ok: true })
})

bloc('garde-fou : refuse un texte piege', () => {
  const { texte, montants } = plein()
  const refus = (t, raison, m = montants) => assert.deepEqual(controlerDigest(t, m), { ok: false, raison })
  refus(`${texte}\n\nAudience\nTelegram : 812`, 'bloc_audience')
  refus(`${texte}\n\nDû ce mois\nMélanie : 1 200 €`, 'bloc_du_ce_mois')
  refus(`Argent\n${texte}`, 'bloc_argent')
  refus(`💶 Argent du jour\n${texte}`, 'bloc_argent')
  refus(texte.replace('Ton point du matin,', `Ton point du matin ${CADRATIN}`), 'tiret_long')
  refus(texte.replace('Ton point du matin,', `Ton point du matin ${DEMI_CADRATIN}`), 'tiret_long')
  refus(`${texte}\nhttps://a.test et https://b.test`, 'liens')
  refus(texte.replace('265 €', '4 812 €'), 'montant_inconnu')
  refus(`${texte}\nCe mois la societe : 265 €`, 'montant_hors_gains')
  refus(texte.replace('Jean Dupont, fil 1a2b3c4d', 'Jean Dupont 139 €, fil 1a2b3c4d'), 'montant_hors_gains')
  refus(texte.replace('Jean Dupont, fil 1a2b3c4d', 'Jean Dupont (139), fil 1a2b3c4d'), 'chiffre_pres_d_un_nom')
  refus(`${texte}\nTes gains en plus : 50 EUR`, 'devise')
  refus(`${texte}\nTes gains en plus : $50`, 'devise')
  // Un montant de ses gains, mais sans autorisation (montants vides) : refuse.
  refus(texte, 'montant_inconnu', [])
  // Un lien seul passe.
  assert.deepEqual(controlerDigest(`${texte}\nhttps://cockpit.test`, montants), { ok: true })
})

bloc('historique de l agent : marqueur puis texte, identifiants du jour', () => {
  const h = entreesHistoriqueDigest('texte', JOUR)
  assert.deepEqual(h.map(x => x.role), ['user', 'assistant'])
  assert.equal(h[0].content, MARQUEUR_DIGEST_HISTORIQUE)
  assert.equal(h[0].id, `digest-animateur-${JOUR}`)
  assert.equal(h[1].content, 'texte')
})

bloc('montants : format francais', () => {
  assert.equal(montantTexte(225), '225 €')
  assert.equal(montantTexte(40.5), '40,50 €')
  assert.equal(montantTexte(1250).replace(/ | /g, ' '), '1 250 €')
})

bloc('branchement : interrupteur, reservation avant envoi, son perimetre, cron non bloquant', () => {
  const d = lire('src/lib/digest-animateur.ts')
  assert.match(d, /process\.env\.DIGEST_ANIMATEUR\?\.trim\(\) !== '0'/)
  const corps = d.slice(d.indexOf('export async function digestAnimateurs'))
  assert.ok(corps.indexOf('if (!digestAnimateurActif())') < corps.indexOf('lireComptesAgent()'), 'interrupteur avant toute lecture')
  assert.ok(corps.indexOf('reserver(p.jour') < corps.indexOf("tgCockpit('sendMessage'"), 'reservation avant l envoi')
  assert.ok(corps.indexOf('p.controle?.ok') < corps.indexOf('reserver(p.jour'), 'garde-fou avant la reservation et l envoi')
  assert.ok(corps.indexOf("tgCockpit('sendMessage'") < corps.indexOf('ajouterAHistoriqueAgent('), 'historique apres un envoi reussi')
  assert.match(d, /relationAbsente\(err\)\) \{[\s\S]{0,200}return \{ \.\.\.b, etat: 'table_absente' \}/, 'table absente : aucun envoi')
  // Destinataires : niveau animateur ET hors allowlist (la regle de niveauAgentTelegram).
  assert.match(d, /\(n\.user_id is not null and a\.user_id is null\) as animateur/)
  assert.match(d, /left join public\.cockpit_niveaux n on n\.user_id = c\.user_id and n\.niveau = 'animateur'/)
  // Ses donnees : EN SON NOM (espace_mon_mois par executeurServeur, support avec ses droits).
  assert.match(d, /executeurServeur\(userId\)\('espace_mon_mois'/)
  assert.match(d, /set local role authenticated/)
  assert.match(d, /from public\.cockpit_support_threads t/)
  assert.doesNotMatch(d, /cockpit_membres_risque|cockpit_abonnements|resume-entete|lireEntete/, 'aucune donnee hors de son espace')
  // Le cron : apres le passage (donc apres le resume), avec un filet.
  const r = lire('src/app/api/cron/liveclub/route.ts')
  assert.ok(r.indexOf('await passageQuotidien()') < r.indexOf('digestAnimateurs('), 'digest apres le passage')
  assert.match(r, /digestAnimateurs\(\)\.catch\(/)
})

console.log(`\n${n} blocs ok`)
process.exit(0)
