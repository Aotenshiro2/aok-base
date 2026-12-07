// Verification HORS LIGNE des droits de l'agent AOK ouvert aux eleves
// (04/12/2026). Aucune base, aucun reseau, aucun modele : les regles pures
// (src/lib/agent-eleve/droits-pur.ts) tournent contre des faits FACTICES.
//
//   node scripts/verifier-agent-eleve.mjs
//
// Cas : membre Live Club (par la raison, et par Stripe seul), formation
// complete, module seul (un, puis deux), non-membre, Live Club illisible,
// abonne du Carnet, ETM, equipe, plafond du jour et du mois atteints ; les
// textes (pas de prix, pas de code promo, aucun lien, une seule question
// hors perimetre) ; pas de tiret long ni de guillemets courbes.
//
// Sort en code 1 au premier ecart.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const D = await import('../src/lib/agent-eleve/droits-pur.ts')
const R = await import('../src/lib/agent-eleve/regles-pur.ts')

const RIEN = { messagesJour: 0, coutMoisMicros: 0 }
const unModule = (titre, id) => ({ slug: `module-${id}`, titre, ouvreTout: false, moduleId: id })
let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }

bloc('membre Live Club (raison du cockpit) : suivi, forfait liveclub', () => {
  const d = D.droitsAgent({ raison: 'liveclub', liveClub: 'oui', acces: [] }, RIEN)
  assert.equal(d.forfait, 'liveclub'); assert.equal(d.perimetre, 'suivi'); assert.equal(d.etatPlafond, 'ok')
  assert.deepEqual(d.plafond, D.PLAFONDS.liveclub)
})

bloc('membre Live Club vu par Stripe seulement : suivi', () => {
  const d = D.droitsAgent({ raison: null, liveClub: 'oui', acces: [] }, RIEN)
  assert.equal(d.forfait, 'liveclub'); assert.equal(d.perimetre, 'suivi')
})

bloc('formation complete (raison formation) : suivi, forfait formation', () => {
  const d = D.droitsAgent({ raison: 'formation', liveClub: 'non', acces: [] }, RIEN)
  assert.equal(d.forfait, 'formation'); assert.equal(d.perimetre, 'suivi'); assert.deepEqual(d.modules, [])
})

bloc('offre qui ouvre tout sans raison : suivi, forfait formation', () => {
  const d = D.droitsAgent({ raison: null, liveClub: 'non', acces: [{ slug: 'x', titre: 'Tout', ouvreTout: true, moduleId: null }] }, RIEN)
  assert.equal(d.forfait, 'formation'); assert.equal(d.perimetre, 'suivi')
})

bloc('rangs Skool premium et vip, acces manuel : suivi', () => {
  for (const raison of ['skool-premium', 'skool-vip', 'manuel']) {
    const d = D.droitsAgent({ raison, liveClub: 'non', acces: [] }, RIEN)
    assert.equal(d.perimetre, 'suivi', raison); assert.equal(d.forfait, 'formation', raison)
  }
})

bloc('abonnes Carnet, Pilotage, Duo, Max : suivi, forfait apps', () => {
  for (const raison of ['carnet-premium', 'duo', 'carnet-max', 'duo-max']) {
    const d = D.droitsAgent({ raison, liveClub: 'non', acces: [] }, RIEN)
    assert.equal(d.perimetre, 'suivi', raison); assert.equal(d.forfait, 'apps', raison)
  }
})

bloc('ETM et equipe : suivi, leur forfait', () => {
  assert.equal(D.droitsAgent({ raison: 'etm', liveClub: 'non', acces: [] }, RIEN).forfait, 'etm')
  assert.equal(D.droitsAgent({ raison: 'equipe', liveClub: 'non', acces: [] }, RIEN).forfait, 'equipe')
})

bloc('module seul : perimetre modules, ce module seulement', () => {
  const d = D.droitsAgent({ raison: null, liveClub: 'non', acces: [unModule('Journaling : la clé de ta progression', 'm1')] }, RIEN)
  assert.equal(d.forfait, 'module'); assert.equal(d.perimetre, 'modules')
  assert.deepEqual(d.modules, ['Journaling : la clé de ta progression']); assert.deepEqual(d.moduleIds, ['m1'])
  const c = D.consigneDroits(d)
  assert.match(c, /acheté seulement ce module : Journaling/)
  assert.match(c, /ce module seulement/)
})

bloc('deux modules, doublons fusionnes et tries', () => {
  const acces = [unModule('Sérénité Financière', 'm2'), unModule('Journaling', 'm1'), unModule('Sérénité Financière', 'm2')]
  const d = D.droitsAgent({ raison: null, liveClub: 'non', acces }, RIEN)
  assert.deepEqual(d.modules, ['Journaling', 'Sérénité Financière']); assert.deepEqual(d.moduleIds, ['m1', 'm2'])
  assert.match(D.consigneDroits(d), /ces modules : Journaling ; Sérénité Financière/)
})

bloc('un palier payant l emporte sur un module achete en plus', () => {
  const d = D.droitsAgent({ raison: 'liveclub', liveClub: 'oui', acces: [unModule('Journaling', 'm1')] }, RIEN)
  assert.equal(d.perimetre, 'suivi'); assert.deepEqual(d.modules, [])
})

bloc('non-membre : orientation, pas de suivi', () => {
  const d = D.droitsAgent({ raison: null, liveClub: 'non', acces: [] }, RIEN)
  assert.equal(d.forfait, 'aucun'); assert.equal(d.perimetre, 'orientation')
  const c = D.consigneDroits(d)
  assert.match(c, /aucun palier payant/); assert.match(c, /pas de suivi/)
})

bloc('Live Club illisible sans autre droit : jamais un faux non', () => {
  const d = D.droitsAgent({ raison: null, liveClub: 'inconnu', acces: [] }, RIEN)
  assert.equal(d.perimetre, 'inconnu')
  assert.match(D.consigneDroits(d), /Ne lui dis jamais qu'il n'est pas membre/)
})

bloc('plafond du jour atteint (Live Club, 30 messages)', () => {
  const p = D.PLAFONDS.liveclub
  assert.equal(D.droitsAgent({ raison: 'liveclub', liveClub: 'oui', acces: [] }, { messagesJour: p.messagesJour - 1, coutMoisMicros: 0 }).etatPlafond, 'ok')
  assert.equal(D.droitsAgent({ raison: 'liveclub', liveClub: 'oui', acces: [] }, { messagesJour: p.messagesJour, coutMoisMicros: 0 }).etatPlafond, 'jour')
})

bloc('plafond du mois atteint (module seul) ; le jour passe avant le mois', () => {
  const p = D.PLAFONDS.module
  const f = { raison: null, liveClub: 'non', acces: [unModule('Journaling', 'm1')] }
  assert.equal(D.droitsAgent(f, { messagesJour: 1, coutMoisMicros: p.coutMoisMicros }).etatPlafond, 'mois')
  assert.equal(D.droitsAgent(f, { messagesJour: p.messagesJour, coutMoisMicros: p.coutMoisMicros }).etatPlafond, 'jour')
})

bloc('des plafonds passes par l appelant (choix de Brice) remplacent la proposition', () => {
  const plafonds = { ...D.PLAFONDS, liveclub: { messagesJour: 5, coutMoisMicros: 10 } }
  assert.equal(D.droitsAgent({ raison: 'liveclub', liveClub: 'oui', acces: [] }, { messagesJour: 5, coutMoisMicros: 0 }, plafonds).etatPlafond, 'jour')
})

bloc('plafonds croissants : module <= apps <= formation <= liveclub <= etm', () => {
  const ordre = ['aucun', 'module', 'apps', 'formation', 'liveclub', 'etm']
  for (let i = 1; i < ordre.length; i++) {
    assert.ok(D.PLAFONDS[ordre[i]].messagesJour >= D.PLAFONDS[ordre[i - 1]].messagesJour, ordre[i])
    assert.ok(D.PLAFONDS[ordre[i]].coutMoisMicros >= D.PLAFONDS[ordre[i - 1]].coutMoisMicros, ordre[i])
  }
})

bloc('textes : une seule question hors perimetre, ni prix, ni code promo, ni lien', () => {
  const textes = [
    D.CONSIGNE_HORS_PERIMETRE, D.CONSIGNE_AVIS_SUR_SES_TRADES, D.CONSIGNE_PROPOSITION_OFFRE,
    D.textePlafondAtteint('jour'), D.textePlafondAtteint('mois'),
    ...['liveclub', null].map(raison => D.consigneDroits(D.droitsAgent({ raison, liveClub: 'non', acces: [] }, RIEN))),
  ]
  for (const t of textes) {
    // Seul lien admis : la page de reservation du coaching donnee par Brice (06/12).
    assert.doesNotMatch(D.PAGE_RESERVATION_COACHING ? t.split(D.PAGE_RESERVATION_COACHING).join('') : t, /https?:\/\//, 'aucun lien en dur')
    assert.doesNotMatch(t, /\d+\s?(€|euros?)/i, 'aucun prix')
    assert.doesNotMatch(t, /code\s+[A-Z0-9]{4,}/, 'aucun code promo')
  }
  assert.match(D.CONSIGNE_HORS_PERIMETRE, /une seule question sur son besoin exact/)
  assert.match(D.CONSIGNE_HORS_PERIMETRE, /jamais donner de code promo/)
  assert.match(D.CONSIGNE_HORS_PERIMETRE, /Un seul lien par message/)
  for (const e of ['jour', 'mois']) assert.match(D.textePlafondAtteint(e), /humain/)
  assert.match(D.CONSIGNE_AVIS_SUR_SES_TRADES, /tu ne tranches jamais un trade/)
  assert.match(D.CONSIGNE_AVIS_SUR_SES_TRADES, /jamais de montant/)
  assert.match(D.CONSIGNE_AVIS_SUR_SES_TRADES, /profit factor/)
  assert.match(D.CONSIGNE_AVIS_SUR_SES_TRADES, /backtests/)
  assert.match(D.CONSIGNE_PROPOSITION_OFFRE, /veux-tu en savoir plus \? Oui ou non/)
  assert.match(D.CONSIGNE_PROPOSITION_OFFRE, /Seulement s'il répond oui/)
  assert.match(D.CONSIGNE_PROPOSITION_OFFRE, /un seul lien/)
  assert.match(D.CONSIGNE_PROPOSITION_OFFRE, /TTC/)
  assert.doesNotMatch(D.CONSIGNE_HORS_PERIMETRE, /sans citer de prix/, 'pas de contradiction sur le prix avec la proposition d offre')
  assert.match(D.CONSIGNE_HORS_PERIMETRE, /un prix seulement après son oui/)
  if (D.PAGE_RESERVATION_COACHING === null) assert.match(D.CONSIGNE_PROPOSITION_OFFRE, /sans donner d'adresse/)
  else assert.ok(D.CONSIGNE_PROPOSITION_OFFRE.includes(D.PAGE_RESERVATION_COACHING), 'la page du coaching est donnee')
  assert.doesNotMatch(D.CONSIGNE_PROPOSITION_OFFRE, /code promo|remise|réduction/i)
  for (const p of ['liveclub', null]) {
    const c = D.consigneDroits(D.droitsAgent({ raison: p, liveClub: 'non', acces: [] }, RIEN))
    assert.ok(c.includes(D.CONSIGNE_PROPOSITION_OFFRE), `proposition d offre dans la consigne (${p})`)
  }
  for (const p of ['liveclub', 'formation', null]) {
    const c = D.consigneDroits(D.droitsAgent({ raison: p, liveClub: 'non', acces: [] }, RIEN))
    assert.ok(c.includes(D.CONSIGNE_AVIS_SUR_SES_TRADES), `avis sur ses trades dans la consigne (${p})`)
  }
})

bloc('regles a valider : accueil court, texte avec le bouton, version, risque une fois par mois', () => {
  assert.ok(R.accueilCourt('Lea').length < 300, 'accueil court')
  assert.match(R.accueilCourt(null), /^Salut ! /)
  assert.ok(R.accueilCourt('Lea').includes(R.BOUTON_ACCEPTER))
  assert.equal(R.BOUTON_ACCEPTER, "J'ai lu et j'accepte")
  assert.match(R.TEXTE_REGLES, /^Merci de valider ce texte avant d'aller plus loin/)
  assert.ok(R.TEXTE_REGLES.length < 3500, 'tient dans un message Telegram')
  assert.doesNotMatch(R.TEXTE_REGLES, /https?:\/\//, 'aucun lien cliquable en dur')
  assert.doesNotMatch(R.TEXTE_REGLES, /\d+\s?(€|euros?)/i, 'aucun prix')
  assert.equal((R.TEXTE_REGLES.match(/aoknowledge\.com/g) || []).length, 1, 'une seule adresse')
  assert.ok(R.TEXTE_REGLES.includes(R.PHRASE_RISQUE_PERTE))
  assert.match(R.TEXTE_REGLES, /tant que tu es membre, puis un an/)
  assert.doesNotMatch(R.TEXTE_REGLES, /intelligence artificielle|une IA\b/i, 'pas d annonce d IA avant l evolution du bot (Brice, 05/12)')
  assert.match(R.TEXTE_REGLES, /mon cerveau est un modèle d'Anthropic|Mon cerveau est un modèle d'Anthropic/)
  assert.ok(Buffer.byteLength(R.DATA_ACCEPTER) <= 64)
  assert.equal(R.reglesAAccepter(null), true)
  assert.equal(R.reglesAAccepter('2026-01-01'), true)
  assert.equal(R.reglesAAccepter(R.VERSION_REGLES), false)
  const t0 = new Date('2026-12-05T10:00:00Z')
  assert.equal(R.rappelRisqueAFaire(null, t0), true)
  assert.equal(R.rappelRisqueAFaire(new Date(t0.getTime() - 29 * 864e5), t0), false)
  assert.equal(R.rappelRisqueAFaire(new Date(t0.getTime() - 30 * 864e5), t0), true)
})

bloc('regles : clic garde, montrees au /start et avant l agent', () => {
  const bm = readFileSync(new URL('../src/lib/liveclub/bot-membre.ts', import.meta.url), 'utf8')
  const conv = bm.slice(bm.indexOf('async function converserAvecAgent('))
  assert.ok(conv.indexOf('reglesAMontrer(u.id, r)') < conv.indexOf('preparerAgentEleve(u.id, r)'), 'les regles avant le modele')
  assert.match(bm, /if \(data === DATA_ACCEPTER\) \{[\s\S]{0,200}enregistrerAcceptation\(u\.id\)/)
  assert.match(bm, /if \(!agentElevesActif\(\) \|\| !r\) return false/)
  assert.match(bm, /if \(start && await reglesAMontrer\(u\.id, r\)\)/)
  const sql = readFileSync(new URL('../prisma/migrations-manual/20261206120000_liveclub_regles.sql', import.meta.url), 'utf8')
  assert.match(sql, /PRIMARY KEY \(telegram_id, version\)/)
  assert.match(sql, /REVOKE ALL ON TABLE public\.cockpit_liveclub_regles FROM anon, authenticated/)
})

bloc('branchement : eteint par defaut, branche dans la conversation du bot', () => {
  const b = readFileSync(new URL('../src/lib/agent-eleve/branchement.ts', import.meta.url), 'utf8')
  assert.match(b, /env\.AGENT_ELEVES_ACTIF === '1'/, 'interrupteur a 1 seulement')
  assert.match(b, /if \(!agentElevesActif\(env\) \|\| !r\) return RIEN/, 'eteint ou non rattache : rien ne change')
  assert.match(b, /catch \(err\)[\s\S]*return RIEN/, 'base illisible : rien ne change')
  const bot = readFileSync(new URL('../src/lib/liveclub/bot-membre.ts', import.meta.url), 'utf8')
  const conv = bot.slice(bot.indexOf('async function converserAvecAgent('))
  const iPrep = conv.indexOf('await preparerAgentEleve(u.id, r)')
  assert.ok(iPrep > 0, 'preparation dans converserAvecAgent')
  assert.ok(iPrep < conv.indexOf('reserverMessageIA(u.id)'), 'plafond lu avant de compter le message')
  assert.ok(iPrep < conv.indexOf('repondreAuMembre('), 'avant l appel au modele')
  assert.match(conv, /\[contexte, agentEleve\.consigne(, reprise \? CONSIGNE_INCOMPRIS : null)?\]\.filter\(Boolean\)/, 'consigne ajoutee au contexte')
})

bloc('fichiers du chantier : pas de tiret long ni de guillemets courbes, pas d email ni de nom loggue', () => {
  for (const f of ['src/lib/agent-eleve/droits-pur.ts', 'src/lib/agent-eleve/regles-pur.ts', 'src/lib/agent-eleve/branchement.ts', 'src/lib/agent-eleve/regles.ts', 'src/lib/agent-eleve/droits.ts', 'scripts/verifier-agent-eleve.mjs']) {
    const t = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
    assert.doesNotMatch(t, /[\u2014\u2013\u201C\u201D\u2018\u2019]/, f)
  }
  const io = readFileSync(new URL('../src/lib/agent-eleve/droits.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(io, /console\.(log|warn|error)\([^)]*email/i)
})

console.log(`\n${n} blocs verifies.`)
