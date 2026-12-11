// Verification HORS LIGNE du code personnel de la seance offerte (offre Noel
// 2026, brief D:\7_Agents\briefs\2026-12-08-noel-code-seance-offerte.md) : le
// format du code, la fenetre de dates (heure de Paris), l'idempotence (la
// requete d'emission, lue comme un texte), la lecture de la reponse « code » de
// Cal (valeur simple ou { value }), l'etat d'un code a la reservation, la ligne
// de « Mon coaching » (textes du Marketing mot pour mot) et le calcul du reste.
// Fonctions pures et lecture de fichiers : aucune base, aucun reseau.
//
// Lancement (depuis apps/journal-d-etude) : node scripts/verifier-codes-noel.mjs
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import * as K from '../src/lib/coaching/codes-noel-pur.ts'
import * as C from '../src/lib/coaching/pur.ts'

let blocs = 0
function bloc(nom, fn) { fn(); blocs++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')

bloc('code : NOEL-XXXX-XXXX, alphabet de 32 signes sans 0, O, 1 ni I', () => {
  assert.equal(K.ALPHABET_CODE.length, 32)
  for (const interdit of ['0', 'O', '1', 'I']) assert.ok(!K.ALPHABET_CODE.includes(interdit), interdit)
  assert.equal(new Set(K.ALPHABET_CODE).size, 32, 'aucun doublon')
  for (let i = 0; i < 2000; i++) {
    const c = K.genererCodeNoel(randomBytes(8))
    assert.ok(K.FORMAT_CODE.test(c), c)
    assert.ok(!/[01OI]/.test(c.slice(5)), c)
  }
  assert.equal(K.genererCodeNoel(new Uint8Array([0, 1, 2, 3, 31, 32, 255, 8])), 'NOEL-2345-Z2ZA')
  assert.throws(() => K.genererCodeNoel(new Uint8Array(4)))
  assert.ok(K.estCodeNoel('NOEL-ABCD-EFGH'))
  assert.ok(!K.estCodeNoel('NOEL-ABCD-EFG0'), 'un zero')
  assert.ok(!K.estCodeNoel('NOEL-ABCO-EFGH'), 'un O')
  assert.ok(!K.estCodeNoel('noel-abcd-efgh'), 'minuscules : la base ne garde que la forme exacte')
})

bloc('code tape par le membre : remis en forme, ou refuse', () => {
  assert.equal(K.normaliserCodeNoel('NOEL-ABCD-EFGH'), 'NOEL-ABCD-EFGH')
  assert.equal(K.normaliserCodeNoel('  noel-abcd-efgh '), 'NOEL-ABCD-EFGH')
  assert.equal(K.normaliserCodeNoel('noel abcd efgh'), 'NOEL-ABCD-EFGH')
  assert.equal(K.normaliserCodeNoel('NOELABCDEFGH'), 'NOEL-ABCD-EFGH')
  assert.equal(K.normaliserCodeNoel('NOEL-ABCD-EFG0'), null)
  assert.equal(K.normaliserCodeNoel('NOEL-ABCD-EFG'), null)
  assert.equal(K.normaliserCodeNoel('NOEL-ABCD-EFGHJ'), null)
  assert.equal(K.normaliserCodeNoel('XMAS-ABCD-EFGH'), null)
  assert.equal(K.normaliserCodeNoel(''), null)
  assert.equal(K.normaliserCodeNoel(null), null)
  assert.equal(K.normaliserCodeNoel({ value: 'NOEL-ABCD-EFGH' }), null)
})

bloc('fenetre : du 20/12 00:00 au 24/12 23:59, heure de Paris', () => {
  // Decembre : Paris = UTC+1.
  assert.equal(K.dansFenetreNoel('2026-12-19T22:59:59Z'), false, '19/12 23:59:59 a Paris')
  assert.equal(K.dansFenetreNoel('2026-12-19T23:00:00Z'), true, '20/12 00:00 a Paris')
  assert.equal(K.dansFenetreNoel('2026-12-13T23:00:00Z'), false, '14/12 00:00 a Paris : ancienne ouverture, fermee')
  assert.equal(K.dansFenetreNoel('2026-12-18T12:00:00Z'), false, '18/12 : avant l ouverture')
  assert.equal(K.dansFenetreNoel('2026-12-22T12:00:00Z'), true)
  assert.equal(K.dansFenetreNoel('2026-12-24T22:59:59Z'), true, '24/12 23:59:59 a Paris')
  assert.equal(K.dansFenetreNoel('2026-12-24T23:00:00Z'), false, '25/12 00:00 a Paris')
  assert.equal(K.dansFenetreNoel(new Date('2027-12-18T12:00:00Z')), false, 'pas l annee suivante')
  assert.equal(K.dansFenetreNoel('demain'), false)
  assert.equal(K.jourParis('2026-12-13T23:30:00Z'), '2026-12-14')
  assert.equal(K.jourParis(Date.parse('2026-12-24T22:30:00Z')), '2026-12-24')
})

bloc('idempotence : un code par achat (reference unique, droit pose avec le code)', () => {
  assert.equal(K.referenceAchat('paypal', '5AB12345CD'), 'paypal:5AB12345CD')
  assert.equal(K.referenceAchat('stripe', 'cs_test_123'), 'stripe:cs_test_123')
  const base = lire('../src/lib/coaching/codes-noel-base.ts')
  assert.ok(/where reference = \$6::text/.test(base), 'le code deja emis est relu')
  assert.ok(/where not exists \(select 1 from deja\)/.test(base), 'pas de second code')
  assert.ok(/on conflict \(reference\) do nothing/.test(base), 'course : pas de second code')
  assert.ok(/select ins\.email, ins\.user_id, \$7::text, 60, 'offert', ins\.code/.test(base), 'le droit seulement avec un code neuf')
  assert.ok(/a\.source \|\| ':' \|\| a\.reference/.test(base), 'rattrapage : meme reference que les chemins d achat')
  const rattrapage = lire('./rattrapage-codes-noel.mjs')
  assert.ok(rattrapage.includes("source: 'rattrapage'"))
  const noel = lire('../src/lib/coaching/codes-noel.ts')
  assert.ok(noel.includes('referenceAchat(a.source, a.reference)'))
  const paypal = lire('../src/app/api/club/paypal/capturer/route.ts')
  assert.ok(paypal.includes("codeNoelApresAchat({ source: 'paypal', reference: c.orderId"))
  const stripe = lire('../src/app/api/academie/achat/webhook/route.ts')
  assert.ok(stripe.includes("codeNoelApresAchat({ source: 'stripe', reference: a.sessionId"))
  const fichier = 'sites/Aoknowledgecom/supabase/migrations/20261211120000_coaching_codes_offerts.sql'
  const candidats = [
    process.env.AOK_WORKSPACE ? new URL(`file://${process.env.AOK_WORKSPACE.replace(/\/$/, '')}/${fichier}`) : null,
    new URL(`../../../${fichier}`, import.meta.url),
  ].filter(Boolean)
  const trouve = candidats.find(u => existsSync(u))
  if (!trouve) throw new Error(`migration introuvable : poser AOK_WORKSPACE (${fichier})`)
  const mig = readFileSync(trouve, 'utf8')
  assert.ok(/reference text not null unique/.test(mig))
  assert.ok(/enable row level security/.test(mig))
})

const evt = (p = {}, declencheur = 'BOOKING_CREATED') => ({
  triggerEvent: declencheur,
  payload: {
    type: 'seance-offerte-de-noel', eventTypeId: 8219571, uid: 'bk_NOEL_0001',
    startTime: '2026-12-20T09:00:00Z', endTime: '2026-12-20T09:50:00Z',
    organizer: { email: 'organisateur@exemple.fr' },
    attendees: [{ email: 'Eleve.Demo@Exemple.FR' }],
    responses: { code: { label: 'Ton code de séance offerte', value: ' noel-abcd-efgh ' } },
    status: 'ACCEPTED', ...p,
  },
})

bloc('webhook : responses.code en valeur simple ou { value }, types et coach', () => {
  const offerts = K.lireTypesOfferts('8219571, seance-offerte-de-noel 9999999=adrien,x=personne')
  assert.deepEqual([...offerts], [['8219571', 'brice'], ['seance-offerte-de-noel', 'brice'], ['9999999', 'adrien'], ['x', 'brice']])
  assert.equal(K.lireTypesOfferts('').size, 0)
  const suivis = new Set(offerts.keys())
  const e = C.lireEvenementCal(evt(), suivis)
  assert.equal(e.geste, 'poser')
  assert.equal(e.code, 'noel-abcd-efgh', '{ value } : lu, espaces retires')
  assert.deepEqual(e.types, ['seance-offerte-de-noel', '8219571'])
  assert.equal(K.normaliserCodeNoel(e.code), 'NOEL-ABCD-EFGH')
  assert.equal(C.lireEvenementCal(evt({ responses: { code: 'NOEL-ABCD-EFGH' } }), suivis).code, 'NOEL-ABCD-EFGH', 'valeur simple')
  assert.equal(C.lireEvenementCal(evt({ responses: {} }), suivis).code, null)
  assert.equal(C.lireEvenementCal(evt({ responses: { code: { value: '' } } }), suivis).code, null)
  assert.equal(C.lireEvenementCal(evt({ responses: undefined }), suivis).code, null)
  assert.equal(K.coachDuTypeOffert(e.types, offerts), 'brice')
  assert.equal(K.coachDuTypeOffert(['autre', '9999999'], offerts), 'adrien', 'le Cal d Adrien, par variable')
  assert.equal(K.coachDuTypeOffert(['consultation-coaching', '7'], offerts), null)
  assert.equal(C.lireEvenementCal(evt({ eventTypeId: 1, type: 'autre' }), suivis).raison, 'type')
})

bloc('reservation : etat du code (valide, absent, inconnu, retire, deja utilise ; rejeu et report)', () => {
  const libre = { id: 'k1', code: 'NOEL-ABCD-EFGH', droit_id: 'd1', reservation_uid: null, retire_le: null }
  assert.equal(K.etatCodeNoel('NOEL-ABCD-EFGH', libre, 'bk_1', null), 'valide')
  assert.equal(K.etatCodeNoel(null, null, 'bk_1', null), 'absent')
  assert.equal(K.etatCodeNoel('NOEL-ABCD-EFGH', null, 'bk_1', null), 'inconnu')
  assert.equal(K.etatCodeNoel('NOEL-ABCD-EFGH', { ...libre, retire_le: '2026-12-20' }, 'bk_1', null), 'retire')
  const pris = { ...libre, reservation_uid: 'bk_1' }
  assert.equal(K.etatCodeNoel('NOEL-ABCD-EFGH', pris, 'bk_2', null), 'deja_utilise')
  assert.equal(K.etatCodeNoel('NOEL-ABCD-EFGH', pris, 'bk_1', null), 'valide', 'meme rendez-vous rejoue')
  assert.equal(K.etatCodeNoel('NOEL-ABCD-EFGH', pris, 'bk_3', 'bk_1'), 'valide', 'report du rendez-vous')
  const t = K.texteAlerteCodeInvalide({ etat: 'deja_utilise', uid: 'bk_NOEL_0001', debut: '2026-12-20T09:00:00Z', annulee: null })
  assert.ok(t.includes('code déjà utilisé') && t.includes('à annuler à la main') && t.includes('20/12/2026 10:00'), t)
  assert.ok(!/@/.test(t), 'aucun email')
})

bloc('Mon coaching : la ligne du code, textes du Marketing mot pour mot', () => {
  const url = 'https://cal.com/brice-delannay/seance-offerte-de-noel'
  const l = K.ligneCode({ code: 'NOEL-ABCD-EFGH', utilise_le: null, coach: 'brice' }, url, C.NOM_COACH)
  assert.equal(l.titre, "1 séance d'1 h offerte")
  assert.equal(l.phrase, 'Ton code : NOEL-ABCD-EFGH. Choisis ton créneau, puis entre ce code au moment de réserver. Il sert une seule fois.')
  assert.deepEqual(l.reserver, { type: 'lien', url: `${url}?code=NOEL-ABCD-EFGH`, libelle: 'Réserver ma séance' })
  assert.deepEqual(l.code, { code: 'NOEL-ABCD-EFGH', utilise: false })
  assert.equal(l.cle, 'code:NOEL-ABCD-EFGH')
  const u = K.ligneCode({ code: 'NOEL-ABCD-EFGH', utilise_le: '2026-12-15T10:00:00Z', coach: 'brice' }, url, C.NOM_COACH)
  assert.equal(u.phrase, 'Séance réservée. Le détail est dans ton mail de Cal.com.')
  assert.deepEqual(u.reserver, { type: 'contact', coach: 'brice', libelle: 'Écrire à Brice' })
  assert.equal(u.code.utilise, true)
  const sansUrl = K.ligneCode({ code: 'NOEL-ABCD-EFGH', utilise_le: null, coach: 'adrien' }, '', C.NOM_COACH)
  assert.deepEqual(sansUrl.reserver, { type: 'contact', coach: 'adrien', libelle: 'Écrire à Adrien' })
  assert.equal(K.urlAvecCode('http://cal.com/x', 'NOEL-ABCD-EFGH'), null, 'https seulement')
  assert.equal(K.urlAvecCode('https://cal.com/x?a=1', 'NOEL-ABCD-EFGH'), 'https://cal.com/x?a=1&code=NOEL-ABCD-EFGH')
})

bloc('calcul du reste : le droit du code a sa propre ligne, la seance liee le consomme', () => {
  const droits = [
    { id: 'd-etm', coach: 'brice', minutes: 720, source: 'etm', reference: null, libelle: null, depuis: '2026-11-01', retire_le: null },
    { id: 'd-code', coach: 'brice', minutes: 60, source: 'offert', reference: 'NOEL-ABCD-EFGH', libelle: null, depuis: '2026-12-15', retire_le: null },
    { id: 'd-off', coach: 'brice', minutes: 60, source: 'offert', reference: null, libelle: null, depuis: '2026-12-01', retire_le: null },
  ]
  const seances = [{ id: 's1', coach: 'brice', debut: '2026-12-20T09:00:00Z', duree_min: 50, statut: 'prevue', source: 'cal', droit_id: 'd-code' }]
  const r = C.resumerCoaching(droits, seances, Date.parse('2026-12-16T00:00:00Z'))
  const cles = r.lignes.map(l => l.cle)
  assert.deepEqual(cles, ['brice:etm', 'brice:code:NOEL-ABCD-EFGH', 'brice:seances'])
  const etm = r.lignes.find(l => l.cle === 'brice:etm')
  assert.equal(etm.restantes_min, 720, 'la seance offerte ne prend rien a l ETM')
  assert.equal(r.lignes.find(l => K.estCleLigneCode(l.cle)).prevues_min, 50)
  assert.ok(!K.estCleLigneCode('brice:seances'))
  assert.deepEqual(r.hors_droits, { brice: 0, melanie: 0, adrien: 0 })
  assert.equal(C.NOM_COACH.adrien, 'Adrien')
  assert.ok(C.estCoach('adrien'))
})

bloc('routes : le webhook et Mon coaching branches', () => {
  const cal = lire('../src/app/api/coaching/cal/route.ts')
  assert.ok(cal.includes('lireTypesOfferts(process.env.CAL_TYPES_SEANCE_OFFERTE)'))
  assert.ok(cal.includes('libererCode(prisma, ev.uid)'), 'une annulation libere le code')
  assert.ok(cal.includes('annulerReservationCal(ev.uid)'))
  assert.ok(/if \(etat !== 'valide' \|\| !ligne\) return \{ etat, pose: null \}/.test(cal), 'rien ne se pose sans code valable')
  const compte = lire('../src/app/api/compte/coaching/route.ts')
  assert.ok(compte.includes('ligneCode(c, url, NOM_COACH)') && compte.includes('process.env.CAL_URL_SEANCE_OFFERTE'))
})

console.log(`\n${blocs} blocs ok`)
