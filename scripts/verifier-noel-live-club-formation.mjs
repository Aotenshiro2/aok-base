// Verification HORS LIGNE de scripts/noel-live-club-formation.mjs (Live Club
// inclus avec Trader autonome, Noel 2026) : la fenetre (heure de Paris), le
// masquage des emails, le tri des achats (retires, essais, deja traites,
// doublons) et les libelles de resultat. Fonctions pures : aucune base, aucun reseau.
//
// Lancement (depuis apps/journal-d-etude) : node scripts/verifier-noel-live-club-formation.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  ACTEUR_NOEL, FENETRE_NOEL, NOTE_NOEL, OFFRE_FORMATION, SQL_ACHATS, dansLaFenetre, estAchatEssai, libelleResultat, masquerEmail, trierAchats,
} from './noel-live-club-formation-pur.mjs'

// Fenetre : 20/12 00:00 Paris = 19/12 23:00 UTC ; 24/12 23:59:59 Paris = 24/12 22:59:59 UTC.
assert.equal(FENETRE_NOEL.debut.toISOString(), '2026-12-19T23:00:00.000Z')
assert.equal(FENETRE_NOEL.finExclue.toISOString(), '2026-12-24T23:00:00.000Z')
assert.equal(dansLaFenetre('2026-12-19T22:59:59.999Z'), false)
assert.equal(dansLaFenetre('2026-12-19T23:00:00.000Z'), true)
assert.equal(dansLaFenetre('2026-12-20T00:00:00+01:00'), true)
assert.equal(dansLaFenetre('2026-12-24T23:59:59+01:00'), true)
assert.equal(dansLaFenetre('2026-12-25T00:00:00+01:00'), false)
assert.equal(dansLaFenetre('2026-12-11T10:00:00Z'), false)
assert.equal(dansLaFenetre(new Date('2026-12-22T12:00:00Z')), true)
assert.equal(dansLaFenetre('pas une date'), false)

// Masquage.
assert.equal(masquerEmail('Alice.Martin@Gmail.com'), 'a***@gmail.com')
assert.equal(masquerEmail(' b@x.fr '), 'b***@x.fr')
assert.equal(masquerEmail(''), '(sans email)')
assert.equal(masquerEmail(null), '(sans email)')
assert.equal(masquerEmail('sansarobase'), '***')
assert.equal(masquerEmail('@domaine.fr'), '***')

// Essais.
assert.equal(estAchatEssai('PayPal X : commande 1 | ACHAT TEST (essai a 1 EUR, a rembourser)'), true)
assert.equal(estAchatEssai('PayPal X : commande 1, capture 2, 997.00 EUR'), false)
assert.equal(estAchatEssai('attestation fournie'), false)
assert.equal(estAchatEssai(null), false)

// Tri.
const d = '2026-12-21T09:00:00Z'
const { retenus, ecartes } = trierAchats([
  { email: 'A@x.fr', debut: d, note: null, retire_le: null, deja_formation: false },
  { email: 'a@x.fr', debut: '2026-12-22T09:00:00Z', note: null, retire_le: null, deja_formation: false },
  { email: 'b@x.fr', debut: d, note: null, retire_le: '2026-12-21T10:00:00Z', deja_formation: false },
  { email: 'c@x.fr', debut: d, note: 'ACHAT TEST (essai a 1 EUR)', retire_le: null, deja_formation: false },
  { email: 'd@x.fr', debut: d, note: null, retire_le: null, deja_formation: true },
  { email: null, debut: d, note: null, retire_le: null, deja_formation: false },
  { email: 'e@x.fr', debut: '2026-12-25T08:00:00Z', note: null, retire_le: null, deja_formation: false },
  { email: 'f@x.fr', debut: d, note: 'PayPal formation : 997.00 EUR', retire_le: null, deja_formation: false },
])
assert.deepEqual(retenus.map(a => a.email), ['a@x.fr', 'f@x.fr'])
assert.deepEqual(ecartes.map(a => [a.email, a.raison]), [
  ['a@x.fr', 'doublon (meme email)'],
  ['b@x.fr', 'acces retire'],
  ['c@x.fr', 'essai'],
  ['d@x.fr', 'deja un acces formation'],
  ['', 'sans email'],
  ['e@x.fr', 'hors fenetre'],
])
assert.deepEqual(
  trierAchats([{ email: 'c@x.fr', debut: d, note: 'essai', retire_le: null, deja_formation: false }], { avecEssais: true }).retenus.length, 1)

// Libelles : jamais l'email en clair.
for (const r of [
  { email: 'zoe@x.fr', resultat: 'accorde', emailEnvoye: true, jusquau: '2027-02-19' },
  { email: 'zoe@x.fr', resultat: 'accorde', emailEnvoye: false, erreur: 'Resend refuse' },
  { email: 'zoe@x.fr', resultat: 'accorde', enchaine: true, jusquau: '2027-06-01' },
  { email: 'zoe@x.fr', resultat: 'deja_abonne' },
  { email: 'zoe@x.fr', resultat: 'echec', erreur: 'Stripe illisible' },
]) {
  const l = libelleResultat(r)
  assert.ok(!l.includes('zoe@'), l)
  assert.ok(l.startsWith('z***@x.fr : '), l)
}
assert.match(libelleResultat({ email: 'z@x.fr', resultat: 'accorde', emailEnvoye: true }), /accorde, mail parti/)
assert.match(libelleResultat({ email: 'z@x.fr', resultat: 'accorde', emailEnvoye: false }), /MAIL PAS PARTI/)
assert.match(libelleResultat({ email: 'z@x.fr', resultat: 'deja_abonne' }), /deja abonne/)
assert.match(libelleResultat({ email: 'z@x.fr', resultat: 'echec' }), /ECHEC/)

// Constantes et garde-fous du script, lus comme un texte.
assert.equal(OFFRE_FORMATION, 'formation-complete')
assert.equal(ACTEUR_NOEL, 'agent:academie-noel')
assert.equal(NOTE_NOEL, 'Noël 2026 : Live Club inclus avec Trader autonome')
assert.match(SQL_ACHATS, /c\.motif = 'formation'/, 'la requete doit lire les acces formation deja poses')
assert.match(SQL_ACHATS, /a\.debut >= \$2::timestamptz/)
assert.match(SQL_ACHATS, /a\.debut <  \$3::timestamptz/)
const script = readFileSync(new URL('./noel-live-club-formation.mjs', import.meta.url), 'utf8')
assert.match(script, /SQL_ACHATS, OFFRE_FORMATION, FENETRE_NOEL\.debut\.toISOString\(\), FENETRE_NOEL\.finExclue\.toISOString\(\)/)
assert.match(script, /motif: 'formation'/)
assert.match(script, /process\.argv\.includes\('--ecrire'\)/)
assert.ok(!/stripe(Post|Delete)/.test(script), 'aucune ecriture Stripe dans le script')

console.log('verifier-noel-live-club-formation : OK')
