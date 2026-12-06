// Tests des ABONNEMENTS EN DOUBLE du Live Club (05/12, Brice) :
// src/lib/liveclub/doublons-abonnements-pur.ts, et le cablage du bot
// (actions-membre.ts, bot-membre.ts) et du passage du matin (passage.ts).
// - les identites reliees d'un membre (rattachement retire, deux emails,
//   compte aoknowledge ecarte, base illisible = lecture d'avant) ;
// - le bot voit deux abonnements, un membre a un abonnement ne voit rien changer ;
// - le geste refuse a deux abonnements et passe la main a l'equipe ;
// - l'alerte du matin : regroupement, une fois par ensemble, ETM, arret
//   programme et pause ignores, option --depuis de l'essai a blanc.
// Aucune base, aucun reseau.
//   node scripts/verifier-doublons-abonnements.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const D = await import('../src/lib/liveclub/doublons-abonnements-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')

const CUS_A = 'cus_MENSUELaaaa1'
const CUS_B = 'cus_FORFAITbbb2'
const CUS_AOK = 'cus_AOKNOWLEDG3'
const MEMBRE = '64090004-0000-4000-8000-000000000001'
const AUTRE = '11111111-0000-4000-8000-000000000002'
const ETM = 'prod_VR1P7PggEH30B9'

/** Un AbonnementResume fictif. */
function abo(o) {
  const formule = o.formule ?? 'mensuel'
  return {
    id: o.id, statut: o.statut ?? 'active', finPeriode: o.fin === undefined ? '2027-01-05T10:00:00Z' : o.fin,
    arretPrevu: o.arret ?? false, pauseJusquau: null, pauseActive: o.pause ?? false, pauseEffective: o.pause ?? false,
    pausePayeJusquau: null, pauseADater: false, metaPauseRestante: false,
    produit: o.produit ?? 'prod_UcOraPncQlbrW4', clientStripe: o.client ?? null, termineLe: o.termineLe ?? null,
    payeJusquau: null, derniereFacture: null,
    montantPeriode: o.montant === null ? null : { centimes: o.montant ?? (formule === 'mensuel' ? 9900 : 23900), devise: 'eur' },
    aRemise: o.remise ?? false, periodicite: formule === 'mensuel' ? 'mois' : '3 mois', prelevementAuto: true, debutLe: null, creeLe: null,
    formule: {
      statut: o.statut ?? 'active', nbLignes: 1, produits: [o.produit ?? 'prod_UcOraPncQlbrW4'], formule,
      finPeriodeSec: null, trialEndSec: null, schedule: null, changement: null, arretPrevu: o.arret ?? false, pauseActive: o.pause ?? false,
    },
  }
}

const MENSUEL = abo({ id: 'sub_MENSUEL00001', client: CUS_A, formule: 'mensuel', fin: '2027-01-05T10:00:00Z' })
const FORFAIT = abo({ id: 'sub_FORFAIT00002', client: CUS_B, formule: 'forfait_3_mois', fin: '2027-02-28T10:00:00Z' })

// Le cas du 30/11 : l'ancien rattachement (client A, email 1) est retire, le nouveau porte B et l'email 2.
const RATT_RETIRE = { telegram_id: 7770005080n, membre_id: MEMBRE, client_stripe: CUS_A, compte: 'melanie', email: 'Un@exemple.test' }
const RATT_ACTIF = { telegram_id: 7770005080n, membre_id: MEMBRE, client_stripe: CUS_B, compte: null, email: 'deux@exemple.test' }

bloc('identites reliees : rattachement retire compris, deux emails, sans doublon', () => {
  const ids = D.identitesReliees({
    rattachements: [RATT_ACTIF, RATT_RETIRE, RATT_ACTIF],
    emailsMembres: [{ email: 'un@exemple.test' }, { email: ' DEUX@exemple.test ' }, { email: null }],
    abonnementsMembres: [{ client_stripe: CUS_A, compte: 'melanie' }],
  })
  assert.deepEqual(ids.clients.sort(), [CUS_A, CUS_B].sort())
  assert.deepEqual(ids.emails.sort(), ['deux@exemple.test', 'un@exemple.test'])
  assert.deepEqual(ids.membres, [MEMBRE])
})

bloc('identites reliees : un client d un autre compte Stripe est ecarte, cockpit_abonnements melanie seulement', () => {
  const ids = D.identitesReliees({
    rattachements: [{ ...RATT_RETIRE, client_stripe: CUS_AOK, compte: 'aoknowledge' }, { ...RATT_ACTIF, client_stripe: 'pas_un_client' }],
    abonnementsMembres: [{ client_stripe: CUS_AOK, compte: 'aoknowledge' }, { client_stripe: CUS_A, compte: null }, { client_stripe: CUS_B, compte: 'melanie' }],
  })
  assert.deepEqual(ids.clients, [CUS_B])
  assert.equal(D.clientMelanieDuRattachement({ client_stripe: CUS_A, compte: null }), CUS_A)
  assert.equal(D.clientMelanieDuRattachement({ client_stripe: CUS_A, compte: 'aoknowledge' }), null)
  assert.deepEqual(D.membresDesRattachements([{ membre_id: 'pas-un-uuid' }, { membre_id: MEMBRE.toUpperCase() }, { membre_id: MEMBRE }]), [MEMBRE])
})

bloc('identites reliees : ce qui s ajoute a la lecture d avant ; base illisible = rien en plus', () => {
  const ids = D.identitesReliees({ rattachements: [RATT_ACTIF, RATT_RETIRE], emailsMembres: [{ email: 'un@exemple.test' }] })
  // Le rattachement actif (B, email 2) est deja lu : seuls A et l'email 1 s'ajoutent.
  assert.deepEqual(D.clientsEnPlus(RATT_ACTIF, ids), { clients: [CUS_A], emails: ['un@exemple.test'] })
  assert.deepEqual(D.clientsEnPlus(RATT_ACTIF, null), { clients: [], emails: [] })
  assert.ok(D.MAX_EMAILS_RELIES >= 2 && D.MAX_EMAILS_RELIES <= 10)
  assert.deepEqual(D.sansDoublonDId([MENSUEL, FORFAIT, MENSUEL]).map(a => a.id), [MENSUEL.id, FORFAIT.id])
  const src = lire('src/lib/liveclub/identites-reliees.ts')
  assert.match(src, /identitesRelieesDuMembre[\s\S]*?catch \(err\) \{[\s\S]*?return null/, 'base illisible : null, jamais une exception')
  assert.ok(!/retire_le is null/.test(src), 'les rattachements retires sont lus')
  const am = lire('src/lib/liveclub/actions-membre.ts')
  assert.match(am, /for \(const c of d\.surs\) tous\.push\(\.\.\.await abonnementsLiveClubDuClient\(c\)\)/, 'clients d avant : une panne jette comme avant')
  assert.match(am, /for \(const c of d\.relies\) \{\s*try \{/, 'client relie : une panne est sautee')
  assert.match(am, /clientsEnPlus\(r, await identitesRelieesDuMembre\(r\)\)/)
})

bloc('le bot voit DEUX abonnements : formule, prix, echeance de chacun, jamais « un seul »', () => {
  const s = D.situationPlusieursAbonnements([MENSUEL, FORFAIT])
  assert.ok(s)
  assert.match(s.texte, /^Tu as deux abonnements Live Club actifs en même temps :/)
  assert.ok(s.texte.includes('- au mois, 99 € par mois, prochaine échéance le 5 janvier 2027'))
  assert.ok(s.texte.includes('- forfait de 3 mois, 239 € tous les 3 mois, prochaine échéance le 28 février 2027'))
  assert.ok(!/un seul/i.test(s.texte))
  assert.ok(!/@|cus_|sub_/.test(s.texte), 'ni email ni identifiant Stripe')
  assert.equal(s.faits.nombre_abonnements_actifs, 2)
  assert.equal(s.faits.plusieurs_abonnements_actifs, true)
  assert.deepEqual(s.faits.abonnements_actifs.map(a => a.formule), ['au mois', 'forfait de 3 mois'])
  assert.ok(!/@|cus_|sub_/.test(JSON.stringify(s.faits)))
  // Trois : en lettres. Prix non lu, remise : dit tel quel.
  const trois = D.situationPlusieursAbonnements([MENSUEL, FORFAIT, abo({ id: 'sub_TROIS0000003', client: CUS_A, montant: null, fin: null })])
  assert.match(trois.texte, /^Tu as trois abonnements/)
  assert.ok(trois.texte.includes('- au mois, prix non lu, prochaine échéance non lue'))
  assert.equal(D.libellePrix(abo({ id: 'sub_x', remise: true })), '99 € par mois (avant remise)')
  const am = lire('src/lib/liveclub/actions-membre.ts')
  assert.match(am, /const plusieurs = situationPlusieursAbonnements\(vivants\)/)
  assert.match(am, /\.\.\.\(plusieurs \? plusieurs\.faits : \{\}\)/)
})

bloc('membre a UN abonnement : aucun changement (phrase et faits d avant)', () => {
  assert.equal(D.situationPlusieursAbonnements([MENSUEL]), null)
  assert.equal(D.situationPlusieursAbonnements([]), null)
  // Un actif et un autre dont l'arret est programme : pas un doublon pour le bot.
  assert.equal(D.situationPlusieursAbonnements([MENSUEL, abo({ ...FORFAIT, id: 'sub_ARRET000004', client: CUS_B, formule: 'forfait_3_mois', arret: true })]), null)
  // Un termine ne compte pas.
  assert.equal(D.situationPlusieursAbonnements([MENSUEL, abo({ id: 'sub_FINI0000005', client: CUS_A, statut: 'canceled' })]), null)
  const am = lire('src/lib/liveclub/actions-membre.ts')
  assert.match(am, /: vivants\.map\(phraseAbonnement\)\.join\('\\n\\n'\)/, 'la phrase d avant pour un seul abonnement')
  assert.ok(am.includes("const a = voie.cible ?? vivants[0]"), 'le geste agit sur le seul abonnement vivant, comme avant')
})

bloc('geste refuse a deux abonnements : phrase claire, demande transmise a l equipe', () => {
  assert.equal(D.texteGesteDoublon(2), "Tu as deux abonnements actifs, je passe la main à l'équipe pour régler ça sans que tu paies deux fois.")
  assert.match(D.texteGesteDoublon(5), /^Tu as 5 abonnements actifs/)
  assert.equal(D.vivantSansArret(MENSUEL), true)
  assert.equal(D.vivantSansArret(abo({ id: 'sub_y', arret: true })), false)
  assert.equal(D.vivantSansArret(abo({ id: 'sub_y', statut: 'past_due' })), true)
  assert.equal(D.vivantSansArret(abo({ id: 'sub_y', statut: 'trialing' })), true)
  assert.equal(D.vivantSansArret(abo({ id: 'sub_y', statut: 'canceled' })), false)
  const am = lire('src/lib/liveclub/actions-membre.ts')
  // (05/12) Le doublon (et le geste ambigu) remonte a l'agent du cockpit : journal, alerte, fil Support
  // (voieDeLaDemande, texteRefusAuMembre : verifier-chemin-geste-cockpit.mjs).
  const bloc2 = am.slice(am.indexOf('const voie = voieDeLaDemande('), am.indexOf('const a = voie.cible ?? vivants[0]'))
  assert.match(bloc2, /if \(voie\.voie === 'refus'\) \{[\s\S]*signalerAuCockpitDepuisBot\([\s\S]*raison: texteRefusAuMembre\(voie\.motif, \{ nbDoublons: voie\.nbDoublons, transmise \}\)/)
  assert.match(bloc2, /equipe: true/)
  // Le refus passe AVANT tout geste (pause, arret, changement, reprise).
  for (const geste of ["type === 'reprise'", "type === 'changement_formule'", "type === 'pause'", "type === 'arret'"]) {
    assert.ok(am.indexOf('const voie = voieDeLaDemande(') < am.indexOf(`if (${geste})`), geste)
  }
  assert.match(am, /async function transmettreAEquipe[\s\S]*?role: 'systeme', texte: note, veutHumain: true/)
  const bot = lire('src/lib/liveclub/bot-membre.ts')
  assert.match(bot, /if \(prep\.transmise\) \{\s*await envoyer\(chat, prep\.raison\)\s*return\s*\}/)
  const agent = lire('src/lib/liveclub/agent-membre.ts')
  assert.match(agent, /if \(prep\.equipe\) humain = true/, 'l agent escalade (equipe)')
})

bloc('alerte : vivant = actif, non arrete, hors pause effective, hors ETM', () => {
  assert.equal(D.vivantPourAlerte(MENSUEL), true)
  assert.equal(D.vivantPourAlerte(abo({ id: 'sub_z', statut: 'past_due' })), true)
  assert.equal(D.vivantPourAlerte(abo({ id: 'sub_z', arret: true })), false, 'arret programme ignore')
  assert.equal(D.vivantPourAlerte(abo({ id: 'sub_z', pause: true })), false, 'pause effective ignoree')
  assert.equal(D.vivantPourAlerte(abo({ id: 'sub_z', produit: ETM })), false, 'ETM ignore')
  assert.equal(D.vivantPourAlerte(abo({ id: 'sub_z', statut: 'canceled', termineLe: '2026-12-05T19:21:00Z' })), false)
  // Essai a blanc --depuis : annule a cette date ou apres = vivant.
  const depuisMs = Date.parse('2026-12-01')
  assert.equal(D.vivantPourAlerte(abo({ id: 'sub_z', statut: 'canceled', termineLe: '2026-12-05T19:21:00Z' }), { depuisMs }), true)
  assert.equal(D.vivantPourAlerte(abo({ id: 'sub_z', statut: 'canceled', termineLe: '2026-11-20T10:00:00Z' }), { depuisMs }), false)
  assert.equal(D.vivantPourAlerte(abo({ id: 'sub_z', statut: 'canceled', termineLe: '2026-12-05T19:21:00Z', produit: ETM }), { depuisMs }), false)
})

const LIENS = {
  rattachements: [RATT_ACTIF, RATT_RETIRE, { telegram_id: 999n, membre_id: AUTRE, client_stripe: 'cus_AUTREcccc33', compte: 'melanie', email: 'autre@exemple.test' }],
  emailsMembres: [{ membre_id: MEMBRE, email: 'un@exemple.test' }, { membre_id: MEMBRE, email: 'deux@exemple.test' }],
  abonnementsMembres: [],
}

bloc('alerte : regroupement par identites (rattachement retire), une fois par ensemble', () => {
  const autre = abo({ id: 'sub_AUTRE000006', client: 'cus_AUTREcccc33' })
  const groupes = D.regrouperParIdentites([MENSUEL, FORFAIT, autre], LIENS)
  assert.equal(groupes.length, 2)
  const g = groupes.find(x => x.abonnements.length === 2)
  assert.deepEqual(g.membres, [MEMBRE])
  assert.deepEqual(g.telegramIds, [7770005080])
  const doublons = D.doublonsAAlerter(groupes)
  assert.equal(doublons.length, 1)
  assert.deepEqual(doublons[0].abonnements.map(a => a.id), ['sub_FORFAIT00002', 'sub_MENSUEL00001'])
  // La cle ne depend pas de l'ordre : une seule alerte pour le meme ensemble.
  assert.equal(D.cleEnsembleDoublon([MENSUEL, FORFAIT]), D.cleEnsembleDoublon([FORFAIT, MENSUEL, FORFAIT]))
  assert.equal(D.cleEnsembleDoublon([MENSUEL, FORFAIT]), 'sub_FORFAIT00002,sub_MENSUEL00001')
  // Un troisieme abonnement = un nouvel ensemble, donc une nouvelle alerte.
  assert.notEqual(D.cleEnsembleDoublon([MENSUEL, FORFAIT, autre]), D.cleEnsembleDoublon([MENSUEL, FORFAIT]))
  // Sans lien en base, l'email du client Stripe relie.
  const seul = D.regrouperParIdentites([MENSUEL, FORFAIT], { rattachements: [], emailsMembres: [], abonnementsMembres: [] })
  assert.equal(seul.length, 2)
  const parEmail = D.regrouperParIdentites([MENSUEL, FORFAIT], {
    rattachements: [], emailsMembres: [{ membre_id: MEMBRE, email: 'un@exemple.test' }, { membre_id: MEMBRE, email: 'deux@exemple.test' }],
    abonnementsMembres: [], emailsClients: new Map([[CUS_A, 'UN@exemple.test'], [CUS_B, 'deux@exemple.test']]),
  })
  assert.equal(parEmail.length, 1)
  assert.deepEqual([...D.clientsLiesEnBase(LIENS)].sort(), [CUS_A, CUS_B, 'cus_AUTREcccc33'].sort())
  // Par cockpit_abonnements (compte melanie seulement).
  const parFiche = D.regrouperParIdentites([MENSUEL, FORFAIT], {
    rattachements: [], emailsMembres: [],
    abonnementsMembres: [{ membre_id: MEMBRE, client_stripe: CUS_A, compte: 'melanie' }, { membre_id: MEMBRE, client_stripe: CUS_B, compte: 'melanie' }],
  })
  assert.equal(parFiche.length, 1)
  assert.deepEqual(parFiche[0].membres, [MEMBRE])
})

bloc('alerte : ETM, arret programme et pause effective ne font pas un doublon', () => {
  const etm = abo({ id: 'sub_ETM00000007', client: CUS_B, produit: ETM })
  const arrete = abo({ id: 'sub_ARRET000008', client: CUS_B, arret: true })
  const pause = abo({ id: 'sub_PAUSE000009', client: CUS_B, pause: true })
  for (const x of [etm, arrete, pause]) {
    assert.equal(D.doublonsAAlerter(D.regrouperParIdentites([MENSUEL, x], LIENS)).length, 0, x.id)
  }
  // --depuis : le mensuel annule le 05/12 revient dans l'essai a blanc.
  const annule = abo({ id: 'sub_MENSUEL00001', client: CUS_A, statut: 'canceled', termineLe: '2026-12-05T19:21:00Z' })
  assert.equal(D.doublonsAAlerter(D.regrouperParIdentites([annule, FORFAIT], LIENS)).length, 0)
  assert.equal(D.doublonsAAlerter(D.regrouperParIdentites([annule, FORFAIT], LIENS), { depuisMs: Date.parse('2026-12-01') }).length, 1)
})

bloc('alerte : le texte (prenom seul, formules, prix, echeances, phrase de la bascule)', () => {
  const emails = new Map([[CUS_A, 'un@exemple.test'], [CUS_B, 'deux@exemple.test']])
  const deux = D.mensuelEtForfaitSurDeuxAdresses([MENSUEL, FORFAIT], c => emails.get(c) ?? null)
  assert.equal(deux, true)
  assert.equal(D.mensuelEtForfaitSurDeuxAdresses([MENSUEL, FORFAIT], () => 'meme@exemple.test'), false, 'meme adresse')
  assert.equal(D.mensuelEtForfaitSurDeuxAdresses([MENSUEL, FORFAIT], () => null), false, 'adresses inconnues : on n affirme rien')
  assert.equal(D.mensuelEtForfaitSurDeuxAdresses([MENSUEL, abo({ id: 'sub_M2', client: CUS_B })], c => emails.get(c) ?? null), false, 'deux mensuels')
  const t = D.texteAlerteDoublon({ prenom: 'Jean-Marc Dupont', abonnements: [MENSUEL, FORFAIT], deuxAdresses: true })
  assert.match(t, /^Live Club, abonnements en double : Jean-Marc a 2 abonnements actifs en même temps\./)
  assert.ok(!t.includes('Dupont'), 'prenom seul')
  assert.ok(t.includes('- au mois, 99 € par mois, prochaine échéance le 5 janvier 2027'))
  assert.ok(t.includes('- forfait de 3 mois, 239 € tous les 3 mois, prochaine échéance le 28 février 2027'))
  assert.ok(t.includes('la bascule du matin (même adresse seulement) ne l\'a pas faite'))
  assert.ok(!/@|cus_|sub_/.test(t))
  assert.ok(!/[\u2014\u2013]/.test(t), 'aucun tiret long')
  const sans = D.texteAlerteDoublon({ prenom: null, abonnements: [MENSUEL, FORFAIT], deuxAdresses: false })
  assert.match(sans, /^Live Club, abonnements en double : Un membre a 2/)
  assert.ok(!sans.includes('bascule'))
})

bloc('alerte : cablage du passage (lecture seule, une fois, panne = rien)', () => {
  const p = lire('src/lib/liveclub/passage.ts')
  const t = p.slice(p.indexOf('async function tacheDoublons'), p.indexOf('// (w) Pseudos du registre (17/11)'))
  assert.ok(t.length > 500)
  assert.match(t, /liens = await lireLiensIdentites\(\)\s*\} catch \(err\) \{\s*erreur\(ctx, [^;]{0,120}'doublons_base_illisible', err\)\s*return/, 'base illisible : rien envoye, une ligne de log')
  assert.match(t, /reserverGeste\(\{[\s\S]*d\.details->>'ensemble' = \$\{ensemble\}/, 'une fois par ensemble')
  assert.match(t, /if \(reserve === null\) \{\s*s\.deja_faits\+\+/)
  assert.match(t, /alerterEquipeDepotPerdu\(texte, `doublon-abonnements-\$\{ensemble\}`, MARQUEUR_ALERTE_DOUBLON\)/)
  assert.match(t, /resultat: 'echec'/, 'rien de livre : reessaye demain')
  // Aucun geste chez Stripe dans la tache.
  for (const interdit of ['programmerArret', 'pauser(', 'annulerArret', 'stripePost', 'retirerDuLiveClub', 'sortir(', 'annulerFacturesOuvertes']) {
    assert.ok(!t.includes(interdit), interdit)
  }
  assert.match(p, /await etape\('doublons', \(\) => tacheDoublons\(ctx, liste\)\)/)
  assert.match(p, /doublons: \{ groupes: 0, alertes: 0, deja_faits: 0, echecs: 0, coupe: false \}/)
  assert.equal(D.REGLE_ALERTE_DOUBLON, 'doublon_abonnements_alerte')
})

bloc('essai a blanc : lecture seule, option --depuis, sortie sans nom ni email', () => {
  const s = lire('scripts/doublons-abonnements-a-blanc.mjs')
  assert.match(s, /--depuis/)
  assert.match(s, /vivantPourAlerte\(a, \{ depuisMs \}\)/)
  for (const v of ['STRIPE_AGENT_KEY_MELANIE', 'RESEND_API_KEY']) assert.ok(s.includes(v), `${v} retiree`)
  for (const interdit of ['alerterEquipeDepotPerdu', 'reserverGeste', 'insert into', 'update public', 'sendMessage', 'stripePost']) {
    assert.ok(!s.includes(interdit), interdit)
  }
  assert.match(s, /slice\(-4\)/, '4 derniers caracteres de l id membre')
})

console.log(`\n${n} blocs ok`)
process.exit(0)
