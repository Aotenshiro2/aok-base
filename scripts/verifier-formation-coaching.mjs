// Verifie les regles pures de la formation complete AVEC le pack coaching de
// 8 h (offre formation-coaching, 2 999 EUR, go de Brice du 30/11/2026), hors
// ligne, sans PayPal ni base : l'offre, la date d'ouverture (01/12/2026 a 0 h,
// Paris), le prix lu en base seulement, la commande relue, les deux lignes de
// l'achat (montant compte une fois), les emails deja valides et les alertes.
//
//   node scripts/verifier-formation-coaching.mjs
//   MIGRATIONS_DIR=<...>/sites/Aoknowledgecom/supabase/migrations node scripts/verifier-formation-coaching.mjs
//
// Node 22 retire les types tout seul : le .ts est importe tel quel.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import {
  OFFRES_PAYPAL, OFFRE_CLUB, OFFRE_COACHING, OFFRE_FORMATION_COACHING, OUVERTURE_FORMATION_COACHING,
  corpsCommande, decisionCommande, lireCommande, modeleEmailClub, modeleEmailCoaching, montantConforme, noteAcces,
  notePackRegroupe, offreDeReference, offrePayPal, prixCommande, referencePack, requeteCapture, texteAlerteCoaching,
  texteAlerteEnAttente, texteAlerteNonNote, texteEmailClub, venteOuverteA, ventePubliqueDe,
} from '../src/lib/academie/club-paypal-pur.ts'
import { SQL_POSER_ACHAT_PAYPAL, SQL_POSER_ACHAT_PAYPAL_REGROUPE } from '../src/lib/academie/requetes.ts'

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }

const UUID = '11111111-2222-3333-4444-555555555555'
const O = OFFRES_PAYPAL['formation-coaching']
// Tirets longs et demi-cadratins, points de suspension, guillemets courbes, espaces insecables.
const TYPO = /[–—…“”‘’  ]/

bloc('l offre : sa cle, son slug, prix en base seulement, case exigee, regroupe formation + pack', () => {
  assert.equal(offrePayPal('formation-coaching'), O)
  assert.equal(O.slug, OFFRE_FORMATION_COACHING)
  assert.equal(OFFRE_FORMATION_COACHING, 'formation-complete-coaching')
  assert.equal(O.prixDefautEur, null, 'aucun prix a defaut : la migration d abord')
  assert.equal(O.renonciation, true, 'la formation s ouvre tout de suite : case exigee')
  assert.deepEqual(O.regroupe, { acces: OFFRE_CLUB, pack: OFFRE_COACHING })
  assert.equal(OFFRE_CLUB, 'formation-complete')
  assert.equal(OFFRE_COACHING, 'coaching-8h')
  assert.ok(O.description.length <= 127)
  assert.ok(!TYPO.test(O.description) && !TYPO.test(O.nom))
  assert.equal(O.referenceMembre, undefined, 'pas de tarif membre')
  assert.equal(O.module, undefined, 'pas un module : pas l email d un module')
  // Les autres offres ne bougent pas.
  assert.equal(OFFRES_PAYPAL.club.prixDefautEur, 1999)
  assert.equal(OFFRES_PAYPAL.club.regroupe, undefined)
  assert.equal(OFFRES_PAYPAL.coaching.regroupe, undefined)
  for (const o of Object.values(OFFRES_PAYPAL)) if (o.cle !== 'formation-coaching') assert.equal(o.ouvertureLe, undefined, o.cle)
})

bloc('reference_id et capture : les siens, distincts de tous, relus a l identique', () => {
  const refs = Object.values(OFFRES_PAYPAL).flatMap(o => [o.reference, o.referenceEssai, ...(o.referenceMembre ? [o.referenceMembre] : [])])
  assert.equal(new Set(refs).size, refs.length, 'aucune reference partagee')
  const prefixes = Object.values(OFFRES_PAYPAL).map(o => o.prefixeCapture)
  assert.equal(new Set(prefixes).size, prefixes.length, 'aucun PayPal-Request-Id partage')
  assert.deepEqual(offreDeReference('formation-coaching-8h'), { offre: O, essai: false })
  assert.deepEqual(offreDeReference('formation-coaching-8h-essai'), { offre: O, essai: true })
  assert.deepEqual(offreDeReference('coaching-8h'), { offre: OFFRES_PAYPAL.coaching, essai: false }, 'le pack seul reste le pack seul')
  assert.equal(requeteCapture('abc123def456ghi78', 'formation-coaching'), 'formcoach-capture-ABC123DEF456GHI78')
})

bloc('ouverture : pas avant le 01/12/2026 a 0 h (Paris), a la seconde ; une date illisible ferme', () => {
  assert.equal(OUVERTURE_FORMATION_COACHING, '2026-11-30T23:00:00.000Z')
  assert.equal(venteOuverteA(O, new Date('2026-11-30T22:59:59.999Z')), false)
  assert.equal(venteOuverteA(O, new Date('2026-11-30T23:00:00.000Z')), true)
  assert.equal(venteOuverteA(O, new Date('2026-12-01T00:00:00+01:00')), true, 'minuit a Paris')
  assert.equal(venteOuverteA(O, new Date('2026-11-30T23:59:00+01:00')), false, '23 h 59 a Paris')
  assert.equal(venteOuverteA(O, new Date('2027-06-01T10:00:00Z')), true)
  assert.equal(venteOuverteA(O, new Date('nope')), false)
  assert.equal(venteOuverteA({ ...O, ouvertureLe: 'pas une date' }, new Date('2030-01-01')), false)
  for (const o of Object.values(OFFRES_PAYPAL)) if (o.cle !== 'formation-coaching') assert.equal(venteOuverteA(o, new Date('2000-01-01')), true, o.cle)
})

bloc('vente publique : la variable ET la date ; la variable posee a l avance ouvre seule a l heure', () => {
  const avant = new Date('2026-11-30T22:00:00Z')
  const apres = new Date('2026-11-30T23:00:01Z')
  assert.equal(ventePubliqueDe(O, '1', avant), false)
  assert.equal(ventePubliqueDe(O, '1', apres), true)
  assert.equal(ventePubliqueDe(O, ' 1 ', apres), true)
  for (const v of [undefined, '', '0', 'true', 'oui']) assert.equal(ventePubliqueDe(O, v, apres), false, String(v))
  // Fermee : l essai admin passe quand meme (avant minuit), personne d autre.
  assert.equal(decisionCommande({ ouvert: false, essai: true, connecte: true, admin: true }), 'ok')
  assert.equal(decisionCommande({ ouvert: false, essai: true, connecte: true, admin: false }), 'droit')
  assert.equal(decisionCommande({ ouvert: false, essai: false, connecte: true, admin: true }), 'ferme')
  assert.equal(decisionCommande({ ouvert: true, essai: false, connecte: false, admin: false }), 'ok')
})

bloc('prix : celui de la base seulement, 1 EUR en essai, rien sans la ligne (essai compris)', () => {
  assert.deepEqual(prixCommande({ offre: O, essai: false, ligne: { prix: 2999 } }), { ok: true, montantEur: 2999 })
  assert.deepEqual(prixCommande({ offre: O, essai: true, ligne: { prix: 2999 } }), { ok: true, montantEur: 1 })
  assert.deepEqual(prixCommande({ offre: O, essai: false, ligne: null }), { ok: false })
  assert.deepEqual(prixCommande({ offre: O, essai: true, ligne: null }), { ok: false })
  assert.deepEqual(prixCommande({ offre: O, essai: false, ligne: { prix: null } }), { ok: false }, 'jamais le 1 999 du Club par defaut')
})

bloc('commande : reference_id, montant, titulaire ; relue comme la formation avec le coaching', () => {
  const corps = corpsCommande({ titulaire: { userId: UUID }, montantEur: 2999, essai: false, offre: O })
  const u = corps.purchase_units[0]
  assert.equal(u.reference_id, 'formation-coaching-8h')
  assert.deepEqual(u.amount, { currency_code: 'EUR', value: '2999.00' })
  assert.equal(u.custom_id, `u:${UUID}`)
  assert.equal(corpsCommande({ titulaire: { email: 'a@exemple.fr' }, montantEur: 1, essai: true, offre: O }).purchase_units[0].reference_id, 'formation-coaching-8h-essai')
  const lu = lireCommande({ id: '5O190127TN364715T', status: 'APPROVED', create_time: '2026-12-01T08:00:00Z', purchase_units: [u] })
  assert.equal(lu.ok, true)
  assert.equal(lu.commande.offre, 'formation-coaching')
  assert.equal(lu.commande.essai, false)
  assert.equal(montantConforme(lu.commande, 2999), true)
  assert.equal(montantConforme(lu.commande, 1999), false, 'une commande a 2 999 ne passe pas pour le prix du Club')
  assert.equal(montantConforme({ ...lu.commande, centimes: 199900 }, 2999), false, 'une commande a 1 999 ne passe pas pour la formation avec le coaching')
  assert.equal(montantConforme(lu.commande, null), false, 'sans prix en base : jamais')
})

bloc('les deux lignes : la commande pour la formation, la commande suffixee pour le pack ; montant une fois', () => {
  assert.equal(referencePack('5o190127tn364715t'), '5O190127TN364715T-COACHING')
  assert.notEqual(referencePack('5O190127TN364715T'), '5O190127TN364715T')
  const sql = SQL_POSER_ACHAT_PAYPAL_REGROUPE
  assert.equal((sql.match(/insert into public\.academie_acces/g) ?? []).length, 2, 'deux lignes, une seule requete')
  assert.equal((sql.match(/on conflict \(reference\) where source = 'paypal' and reference is not null do nothing/g) ?? []).length, 2, 'idempotent : l index des references PayPal, deux fois')
  assert.match(sql, /o\.id, 'paypal', \$4::text, \$5::numeric, now\(\), null, \$6::timestamptz, 'paypal', \$7::text, \$8::text, 'brice'/, 'la formation : montant, renonciation et paiement comme un achat du Club')
  assert.match(sql, /p\.id, 'paypal', \$10::text, null, now\(\), null, null, 'paypal', \$11::text, null, 'brice'/, 'le pack : ni montant, ni renonciation, ni paiement')
  assert.match(sql, /where exists \(select 1 from p\)/)
  assert.match(sql, /where exists \(select 1 from o\)/, 'les deux ou aucune')
  assert.ok(!/\$12/.test(sql))
  for (const k of ['offre_connue', 'cree', 'cree_pack']) assert.match(sql, new RegExp(`as ${k}\\b`))
  // La ligne de la formation est la meme que celle d'un achat du Club (meme forme d'insertion).
  assert.ok(SQL_POSER_ACHAT_PAYPAL.includes("select $1::uuid, $2::text, o.id, 'paypal', $4::text, $5::numeric, now(), null, $6::timestamptz, 'paypal', $7::text, $8::text, 'brice'"))
})

bloc('notes des deux lignes : retrouver la commande, le montant dit une fois, sans typographie', () => {
  const a = noteAcces({ orderId: 'ORDER12345', captureId: 'CAPTURE6789', centimes: 299900, essai: false, renonciationLe: new Date(), payeurEmail: null, email: 'a@exemple.fr', offre: 'formation-coaching' })
  assert.match(a, /^PayPal Formation complete \+ coaching 8 h : commande ORDER12345, capture CAPTURE6789, 2999\.00 EUR$/)
  const p = notePackRegroupe({ orderId: 'ORDER12345', captureId: 'CAPTURE6789', centimes: 299900, essai: false, offre: 'formation-coaching' })
  assert.match(p, /commande ORDER12345, capture CAPTURE6789/)
  assert.match(p, /porte une seule fois par la ligne formation-complete de la meme commande \(reference ORDER12345\)/)
  assert.match(notePackRegroupe({ orderId: 'O1', captureId: 'C1', centimes: 100, essai: true, offre: 'formation-coaching' }), /ACHAT TEST/)
  for (const t of [a, p]) { assert.ok(!TYPO.test(t)); assert.ok(t.length <= 1000) }
})

bloc('emails : les deux textes deja valides, mot pour mot ; le coaching dans sa variante sans montant', () => {
  const club = modeleEmailClub({ email: 'a@exemple.fr', essai: false, montant: '2 999 euros', prenom: 'Marc' })
  assert.match(club.paragraphes[1], /^Bienvenue dans le 10% Club\. Merci, votre paiement de 2 999 euros est bien reçu, et la formation complète est ouverte, à vie\./)
  const coaching = modeleEmailCoaching({ email: 'a@exemple.fr', essai: false, montant: null, prenom: 'Marc', reservation: null })
  assert.equal(coaching.paragraphes[1], 'Merci, votre paiement est bien reçu : vos 8 h de coaching individuel avec Brice vous attendent. Si vous payez en 4 fois, les échéances sont gérées par PayPal, pas par nous.')
  assert.equal(coaching.sujet, 'Votre coaching avec Brice est confirmé')
  assert.ok(texteEmailClub(club).includes('aoknowledge.com/connexion'))
})

bloc('alerte de l equipe : la version 2 999 EUR avec la formation, ce qu il reste a faire', () => {
  const base = { orderId: 'ORDER12345', captureId: 'CAPTURE6789', centimes: 299900, essai: false, email: 'a@exemple.fr', payeurEmail: null, membreClub: true, reservation: null }
  const t = texteAlerteCoaching({ ...base, emailEnvoye: true, avecFormation: true })
  assert.match(t, /^Formation complete \+ coaching 8 h PAYE \(version 2 999 EUR avec la formation\) : 2999\.00 EUR par PayPal\./)
  assert.match(t, /La formation complete est ouverte et le pack coaching 8 h note, par la meme commande\./)
  assert.match(t, /A FAIRE : le contacter sous 48 h/)
  assert.match(t, /Commande ORDER12345, capture CAPTURE6789\./)
  assert.match(texteAlerteCoaching({ ...base, emailEnvoye: false, avecFormation: true }), /NON envoyes/)
  assert.match(texteAlerteCoaching({ ...base, emailEnvoye: true, avecFormation: true, essai: true, centimes: 100 }), /essai a 1 EUR, a rembourser/)
  // Le coaching seul garde son alerte.
  assert.match(texteAlerteCoaching({ ...base, emailEnvoye: true }), /^Coaching 8 h PAYE : 2999\.00 EUR/)
  assert.ok(!TYPO.test(t))
})

bloc('alertes non note et en attente : couvrent l offre regroupee', () => {
  const nn = texteAlerteNonNote({ orderId: 'ORDER12345', captureId: 'CAPTURE6789', centimes: 299900, essai: false, email: 'a@exemple.fr', offre: 'formation-coaching' })
  assert.match(nn, /^Formation complete \+ coaching 8 h : paiement PayPal ENCAISSE mais NON NOTE en base\./)
  assert.match(nn, /Ni la formation ni le pack coaching 8 h ne sont notes/)
  assert.match(nn, /"order_id":"ORDER12345"/)
  const club = texteAlerteNonNote({ orderId: 'O1', captureId: 'C1', centimes: 199900, essai: false, email: null, offre: 'club' })
  assert.equal(club.split('\n').length, 3, 'le Club garde ses trois lignes')
  const at = texteAlerteEnAttente({ orderId: 'ORDER12345', captureId: 'CAPTURE6789', centimes: 299900, essai: false, email: 'a@exemple.fr', offre: 'formation-coaching' })
  assert.match(at, /^Formation complete \+ coaching 8 h : paiement PayPal EN ATTENTE\./)
  assert.match(at, /La formation n'est PAS ouverte et le coaching n'est PAS note/)
  assert.match(at, /acces prevu pour a@exemple\.fr/)
  for (const x of [nn, at]) assert.ok(!TYPO.test(x))
})

bloc('deja la formation (30/11, Orchestre Prix) : commande refusee, GET le dit au compte, essai admin a part', () => {
  const lire = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
  const cmd = lire('../src/app/api/club/paypal/commande/route.ts')
  const i = cmd.indexOf("if (offre.cle === 'formation-coaching' && !essai) {")
  assert.ok(i > cmd.indexOf('const titulaire = titulaireDe('), 'apres le titulaire')
  assert.ok(i < cmd.indexOf('creerCommande(config'), 'avant toute commande PayPal')
  const b = cmd.slice(i, cmd.indexOf('\n  }\n', i))
  assert.match(b, /await aAchatClub\(\{ userId: titulaire\.userId \?\? null, email: titulaire\.email \?\? null \}\)/)
  assert.match(b, /return refus\('indisponible', 503\)/, 'base illisible : pas de commande')
  assert.match(b, /if \(deja\) \{[\s\S]*return refus\('deja_formation', 403\)/)
  const get = lire('../src/app/api/club/paypal/route.ts')
  assert.match(get, /if \(offre\.cle === 'formation-coaching' && req\.headers\.get\('authorization'\)\)/)
  assert.match(get, /return userId \? await aAchatClub\(\{ userId, email: null \}\) : null/)
  assert.match(get, /if \(deja !== null\) return NextResponse\.json\(\{ \.\.\.corps, deja_formation: deja \}, \{ headers \}\)/)
  assert.match(get, /return NextResponse\.json\(corps, \{ headers \}\)/, 'sans jeton : la reponse d avant')
  // aAchatClub lit l'offre formation-complete active (SQL_MEMBRE_OFFRE), par le compte et l'email.
  const cp = lire('../src/lib/academie/club-paypal.ts')
  assert.match(cp, /SQL_MEMBRE_OFFRE, p\.userId, p\.email, OFFRE_CLUB\)/)
})

const dir = process.env.MIGRATIONS_DIR ||new URL('../../../sites/Aoknowledgecom/supabase/migrations/', import.meta.url).pathname
const fichier = `${dir.replace(/\/$/, '')}/20261130200000_academie_offre_formation_coaching.sql`
if (existsSync(fichier)) {
  bloc('migration : l offre en base, 2 999, pack, paypal, rejouable, rien d autre', () => {
    const sql = readFileSync(fichier, 'utf8')
    const code = sql.split('\n').filter(l => !l.trim().startsWith('--')).join('\n')
    assert.match(code, /insert into public\.academie_offres \(slug, titre, type, canal, ouvre_tout, prix_eur, cockpit_offre_id, note\)/)
    assert.match(code, /'formation-complete-coaching', '[^']+', 'pack', 'paypal', false, 2999, null,/)
    assert.match(code, /on conflict \(slug\) do nothing;/)
    assert.equal((code.match(/;/g) ?? []).length, 2, 'aucun point-virgule dans les chaines (appliquer-migration.sh decoupe dessus)')
    assert.ok(!/academie_offre_contenus|coaching_packs|create table|alter table|drop /i.test(code), 'n ouvre rien par elle-meme')
    assert.ok(!TYPO.test(sql))
  })
} else {
  console.log(`--  migration non trouvee (${fichier}) : MIGRATIONS_DIR=<...>/supabase/migrations pour la verifier`)
}

console.log(`\n${n} blocs ok`)
