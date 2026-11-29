// Tests du BOT DES MEMBRES BLOQUE (Brice, 29/11) :
// - le classement des reponses Telegram (seul le vrai blocage compte) ;
// - l'etat (blocage plus recent que le dernier message entrant), les anciennes traces ;
// - la decision : acces broker gratuit sorti, abonne alerte seule, exempte et admin proteges ;
// - les interrupteurs (LIVECLUB_BOT_BLOQUE, LIVECLUB_BOT_BLOQUE_SORTIES, sortiesActives) ;
// - l'alerte a l'equipe, les phrases du journal et du resume, la consigne d'Agent AOK ;
// - le cablage : note a l'envoi (appelTelegram, fichiers), conseils d'accueil et
//   relances des lots par envoyer(), sonde avant d'agir, plafond, sans ban.
// Aucune base, aucun reseau.
// node scripts/verifier-bot-bloque.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const B = await import('../src/lib/liveclub/bot-bloque-pur.ts')
const C = await import('../src/lib/liveclub/config.ts')
const P = await import('../src/lib/liveclub/pur.ts')
const R = await import('../src/lib/liveclub/resume-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')
const tranche = (src, debut, fin) => {
  const i = src.indexOf(debut)
  assert.ok(i >= 0, `introuvable : ${debut}`)
  const j = fin ? src.indexOf(fin, i + debut.length) : src.length
  assert.ok(j > i, `fin introuvable : ${fin}`)
  return src.slice(i, j)
}

bloc('classement des reponses Telegram : seul « bot was blocked by the user » compte', () => {
  const r = (code, description) => ({ ok: false, code, erreur: `Telegram sendMessage : ${description}` })
  assert.equal(B.classerReponseTelegram({ ok: true }), 'ok')
  assert.equal(B.classerReponseTelegram(r(403, 'Forbidden: bot was blocked by the user')), 'bloque')
  assert.equal(B.classerReponseTelegram(r(403, 'Forbidden: user is deactivated')), 'desactive')
  assert.equal(B.classerReponseTelegram(r(403, "Forbidden: bot can't initiate conversation with a user")), 'jamais_ouvert')
  assert.equal(B.classerReponseTelegram(r(403, 'Forbidden: bot is not a member of the channel chat')), 'refus_autre')
  assert.equal(B.classerReponseTelegram(r(400, 'Bad Request: chat not found')), 'introuvable')
  assert.equal(B.classerReponseTelegram(r(429, 'Too Many Requests: retry after 5')), 'limite')
  assert.equal(B.classerReponseTelegram(r(500, 'Internal Server Error')), 'panne')
  assert.equal(B.classerReponseTelegram(r(502, 'Bad Gateway')), 'panne')
  assert.equal(B.classerReponseTelegram(r(null, 'fetch failed')), 'panne')
  assert.equal(B.classerReponseTelegram({ ok: false, erreur: 'Forbidden: bot was blocked by the user' }), 'panne', 'sans code : ne compte pas')
  // Un 400 qui porte le meme mot ne compte pas non plus.
  assert.equal(B.classerReponseTelegram(r(400, 'bot was blocked by the user')), 'autre')
  const vrais = [
    r(403, 'Forbidden: bot was blocked by the user'), r(403, 'Forbidden: user is deactivated'),
    r(403, "Forbidden: bot can't initiate conversation with a user"), r(400, 'Bad Request: chat not found'),
    r(429, 'Too Many Requests'), r(500, 'x'), r(null, 'x'), { ok: true },
  ].map(B.estVraiBlocage)
  assert.deepEqual(vrais, [true, false, false, false, false, false, false, false])
})

bloc('a noter : envoi prive du bot seulement, jamais un groupe', () => {
  const bloque = { ok: false, code: 403, erreur: 'Telegram sendMessage : Forbidden: bot was blocked by the user' }
  assert.equal(B.blocageANoter('sendMessage', { chat_id: 12345 }, bloque), 12345)
  assert.equal(B.blocageANoter('sendPhoto', { chat_id: '12345' }, bloque), 12345)
  assert.equal(B.blocageANoter('sendChatAction', { chat_id: 12345 }, bloque), 12345)
  assert.equal(B.blocageANoter('sendMessage', { chat_id: -100123 }, bloque), null, 'groupe')
  assert.equal(B.blocageANoter('getChatMember', { chat_id: 12345 }, bloque), null, 'pas un envoi')
  assert.equal(B.blocageANoter('sendMessage', { chat_id: 12345 }, { ...bloque, code: 400 }), null)
  assert.equal(B.blocageANoter('sendMessage', { chat_id: 12345 }, { ok: false, code: 403, erreur: 'Forbidden: user is deactivated' }), null)
})

bloc('etat : bloque = blocage plus recent que le dernier message entrant ; anciennes traces', () => {
  assert.deepEqual(B.etatBotBloque({ blocages: [], dernierEntrant: null }), { bloque: false, depuis: null })
  assert.deepEqual(B.etatBotBloque({ blocages: ['2026-11-20T10:00:00Z'], dernierEntrant: null }), { bloque: true, depuis: '2026-11-20T10:00:00.000Z' })
  // Il a reecrit au bot apres : plus bloque.
  assert.equal(B.etatBotBloque({ blocages: ['2026-11-20T10:00:00Z'], dernierEntrant: '2026-11-21T08:00:00Z' }).bloque, false)
  // Reecrit, puis rebloque : nouvel episode, depuis = le premier blocage apres le message.
  assert.deepEqual(
    B.etatBotBloque({ blocages: ['2026-11-20T10:00:00Z', '2026-11-25T09:00:00Z', '2026-11-27T09:00:00Z'], dernierEntrant: '2026-11-21T08:00:00Z' }),
    { bloque: true, depuis: '2026-11-25T09:00:00.000Z' },
  )
  assert.equal(B.traceDeBlocage({ telegram: { code: 403, libelle: 'Forbidden: bot was blocked by the user' } }), true)
  assert.equal(B.traceDeBlocage({ telegram: { code: '403', libelle: 'bot was blocked by the user' } }), true)
  assert.equal(B.traceDeBlocage({ telegram: { code: 403, libelle: 'Forbidden: user is deactivated' } }), false)
  assert.equal(B.traceDeBlocage({ telegram: { code: 403, libelle: "Forbidden: bot can't initiate conversation with a user" } }), false)
  assert.equal(B.traceDeBlocage({ telegram: { code: 400, libelle: 'blocked by the user' } }), false)
  assert.equal(B.traceDeBlocage({}), false)
  assert.equal(B.traceDeBlocage(null), false)
  // La meme condition en SQL (anciennes traces : 403 et libelle « blocked by the user » seulement).
  const etat = lire('src/lib/liveclub/bot-bloque.ts')
  assert.match(etat, /g\.details->'telegram'->>'code' = '403' and g\.details->'telegram'->>'libelle' ilike '%blocked by the user%'/)
  assert.match(etat, /g\.details->>'bot_bloque_efface_le' is null/)
  assert.match(etat, /and \(c\.maj_le is null or g\.fait_le > c\.maj_le\)/)
  assert.match(etat, /join public\.cockpit_telegram_membres m on m\.telegram_id = g\.telegram_id and m\.present/)
  // Une fois par episode : pas de nouvelle ligne s'il est deja bloque.
  assert.match(etat, /select \$1::bigint, 'rappel', 'echec', \$2::text, 'bot_bloque', \$3::jsonb\n\s+where not exists \(/)
  assert.ok(!/delete from/i.test(etat), 'rien n est supprime du journal')
})

bloc('decision : broker gratuit sorti ; abonne alerte seule ; exempte, admin, createur proteges', () => {
  const base = { presence: 'oui', intouchable: false, droit: 'oui' }
  assert.deepEqual(B.decisionBotBloque({ ...base, raison: 'acces_broker', abonnementParEmail: false }), { action: 'sortir', acces: 'acces_broker' })
  // Un abonnement trouve par l'email de l'acces : abonne, jamais sorti.
  assert.deepEqual(B.decisionBotBloque({ ...base, raison: 'acces_broker', abonnementParEmail: true }), { action: 'alerter', acces: 'abonnement' })
  assert.deepEqual(B.decisionBotBloque({ ...base, raison: 'acces_broker', abonnementParEmail: null }), { action: 'inconnu' })
  assert.deepEqual(B.decisionBotBloque({ ...base, raison: 'abonnement' }), { action: 'alerter', acces: 'abonnement' })
  assert.deepEqual(B.decisionBotBloque({ ...base, raison: 'acces_manuel' }), { action: 'alerter', acces: 'acces_manuel' })
  assert.deepEqual(B.decisionBotBloque({ ...base, raison: 'exemption' }), { action: 'proteger' })
  assert.deepEqual(B.decisionBotBloque({ ...base, intouchable: true, raison: 'acces_broker', abonnementParEmail: false }), { action: 'proteger' })
  assert.deepEqual(B.decisionBotBloque({ presence: 'non', intouchable: false, droit: 'oui', raison: 'acces_broker', abonnementParEmail: false }), { action: 'absent' })
  assert.deepEqual(B.decisionBotBloque({ presence: 'inconnu', intouchable: false, droit: 'oui', raison: 'acces_broker', abonnementParEmail: false }), { action: 'inconnu' })
  assert.deepEqual(B.decisionBotBloque({ ...base, droit: 'inconnu', raison: null }), { action: 'inconnu' })
  assert.deepEqual(B.decisionBotBloque({ ...base, droit: 'non', raison: null }), { action: 'sans_droit' })
  // Aucun cas, hors acces broker gratuit, ne sort.
  for (const raison of ['exemption', 'abonnement', 'acces_manuel', null]) {
    for (const intouchable of [true, false]) {
      for (const abonnementParEmail of [true, false, null]) {
        const d = B.decisionBotBloque({ presence: 'oui', intouchable, droit: 'oui', raison, abonnementParEmail })
        assert.notEqual(d.action, 'sortir', `${raison} ${intouchable}`)
      }
    }
  }
})

bloc('interrupteurs : regle active par defaut, sortie coupee par defaut, et la bascule generale', () => {
  const garde = { ...process.env }
  const poser = (o) => {
    for (const k of ['LIVECLUB_BOT_BLOQUE', 'LIVECLUB_BOT_BLOQUE_SORTIES', 'LIVECLUB_SORTIES_ACTIVES']) delete process.env[k]
    Object.assign(process.env, o)
  }
  try {
    poser({})
    assert.equal(C.botBloqueActif(), true)
    assert.equal(C.sortiesBotBloqueActives(), false)
    poser({ LIVECLUB_BOT_BLOQUE: '0' })
    assert.equal(C.botBloqueActif(), false)
    poser({ LIVECLUB_BOT_BLOQUE_SORTIES: '1' })
    assert.equal(C.sortiesBotBloqueActives(), false, 'sans sortiesActives')
    poser({ LIVECLUB_SORTIES_ACTIVES: '1' })
    assert.equal(C.sortiesBotBloqueActives(), false, 'sans LIVECLUB_BOT_BLOQUE_SORTIES')
    poser({ LIVECLUB_BOT_BLOQUE_SORTIES: '1', LIVECLUB_SORTIES_ACTIVES: '1' })
    assert.equal(C.sortiesBotBloqueActives(), true)
    poser({ LIVECLUB_BOT_BLOQUE_SORTIES: '1', LIVECLUB_SORTIES_ACTIVES: '1', LIVECLUB_BOT_BLOQUE: '0' })
    assert.equal(C.sortiesBotBloqueActives(), false, 'regle coupee')
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in garde)) delete process.env[k]
    Object.assign(process.env, garde)
  }
  const config = lire('src/lib/liveclub/config.ts')
  assert.match(config, /return process\.env\.LIVECLUB_BOT_BLOQUE\?\.trim\(\) !== '0'/)
  assert.match(config, /return botBloqueActif\(\) && process\.env\.LIVECLUB_BOT_BLOQUE_SORTIES\?\.trim\(\) === '1' && sortiesActives\(\)/)
})

bloc('alerte a l equipe : qui, l acces, ce qui est fait, comment il revient ; sans tiret long', () => {
  const sorti = B.texteAlerteBotBloque({ qui: 'Jean @jean', telegramId: 42, acces: 'acces_broker', issue: 'sorti' })
  const l = sorti.split('\n')
  assert.equal(l.length, 3)
  assert.equal(l[0], 'Bot des membres bloqué : Jean @jean (u42), accès gratuit par le broker.')
  assert.match(l[1], /sorti du groupe, sans blocage\. Aucun message ne lui est parti/)
  assert.match(l[2], /il débloque le bot et rouvre \/menu pour recevoir son lien\. Son accès broker est encore valide, son droit le laisse rentrer\./)
  assert.match(B.texteAlerteBotBloque({ qui: null, telegramId: 42, acces: 'acces_broker', issue: 'simule' }), /^Bot des membres bloqué : u42, accès gratuit par le broker\.\nSortie simulée/)
  const abonne = B.texteAlerteBotBloque({ qui: 'Jean', telegramId: 42, acces: 'abonnement', issue: 'abonne' })
  assert.match(abonne, /abonné au Live Club\.\nIl paie son abonnement : il reste dans le groupe, rien n'a été fait\./)
  assert.match(abonne, /débloque le bot et rouvre \/menu/)
  assert.match(B.texteAlerteBotBloque({ qui: 'Jean', telegramId: 42, acces: 'acces_manuel', issue: 'acces_manuel' }), /posé à la main/)
  for (const issue of ['sorti', 'simule', 'abonne', 'acces_manuel']) {
    const t = B.texteAlerteBotBloque({ qui: 'Jean', telegramId: 42, acces: issue === 'abonne' ? 'abonnement' : issue === 'acces_manuel' ? 'acces_manuel' : 'acces_broker', issue })
    assert.ok(!new RegExp(`[${String.fromCharCode(0x2014, 0x2013, 0x201c, 0x201d, 0x2019)}]`).test(t), `${issue} : tiret long ou guillemet courbe`)
    assert.ok(!/\bbann/i.test(t), `${issue} : ban`)
  }
  assert.match(B.MARQUEUR_ALERTE_BOT_BLOQUE, /^\[système\] Alerte « bot des membres bloqué ».+ce n'est pas une question de l'équipe\)\.$/)
})

bloc('journal et resume : la sortie et l alerte ont leur phrase, la note n en a pas', () => {
  const g = (geste, resultat, regle, details = {}) => P.phraseGeste({ geste, resultat, regle, details })
  assert.match(g('retrait', 'fait', 'bot_bloque'), /Sortie du groupe, sans blocage : bot des membres bloqué, accès gratuit par le broker\./)
  assert.match(g('rappel', 'fait', 'bot_bloque_alerte', { issue: 'sorti' }), /sorti du groupe sans blocage, l'équipe est prévenue/)
  assert.match(g('rappel', 'fait', 'bot_bloque_alerte', { issue: 'simule' }), /sortie simulée/)
  assert.match(g('rappel', 'fait', 'bot_bloque_alerte', { issue: 'abonne' }), /il garde le groupe \(abonné\)/)
  assert.equal(g('rappel', 'echec', 'bot_bloque'), null)
  const ev = (geste, resultat, regle) => R.evenementDeGeste({ id: '1', geste, resultat, regle, details: {}, telegramId: null, membreId: null, faitLe: '2026-11-29' })
  assert.deepEqual(ev('retrait', 'fait', 'bot_bloque'), { rubrique: 'sorties', detail: 'a bloqué le bot des membres (accès gratuit par le broker) : sorti du groupe sans blocage' })
  assert.equal(ev('retrait', 'simule', 'bot_bloque'), null)
  assert.equal(ev('rappel', 'echec', 'bot_bloque'), null)
})

bloc('consigne d Agent AOK : il sait expliquer l alerte', () => {
  const src = lire('src/lib/agent-cockpit.ts')
  assert.match(src, /BOT DES MEMBRES BLOQUÉ \(règle de Brice, 29\/11\)/)
  assert.match(src, /regle 'bot_bloque_alerte'/)
  assert.match(src, /il débloque le bot et rouvre \/menu pour son lien/)
})

bloc('note a l envoi : appelTelegram et les fichiers du bot des membres passent par la classification', () => {
  const tg = lire('src/lib/liveclub/telegram.ts')
  const appel = tranche(tg, 'export async function appelTelegram(', 'async function appelTelegramBrut(')
  assert.match(appel, /const r = await appelTelegramBrut\(methode, corps\)\n\s+await noterSiBloque\(methode, corps, r\)\n\s+return r/)
  const noter = tranche(tg, 'async function noterSiBloque(', 'export async function appelTelegram(')
  assert.match(noter, /const tid = blocageANoter\(methode, corps, r\)/)
  assert.match(noter, /await import\('\.\/bot-bloque'\)/)
  assert.match(noter, /catch \(err\)/, 'ne jette pas')
  const fichier = tranche(tg, 'export async function envoyerFichierTelegram(', 'async function envoyerFichierBrut(')
  assert.match(fichier, /if \(bot === 'liveclub'\) await noterSiBloque\(methode, champs, r\)/)
  // envoyer() passe par appelTelegram.
  const envoyer = tranche(tg, 'export async function envoyer(', 'export async function repondreBouton(')
  assert.match(envoyer, /const r = await appelTelegram\('sendMessage', \{/)
  // Le seul fetch de sendMessage est dans appelTelegramBrut (pas de chemin de contournement).
  assert.equal((tg.match(/fetch\(`\$\{API_TG\}\/bot\$\{jeton\}\/\$\{methode\}`/g) ?? []).length, 2, 'appelTelegramBrut et envoyerFichierBrut')
})

bloc('conseils d accueil et relances des lots : leur refus est attrape (envoyer, prevenir)', () => {
  const passage = lire('src/lib/liveclub/passage.ts')
  const tip = tranche(passage, 'async function tipDuMembre(', '\nasync function ')
  assert.match(tip, /const r = await envoyer\(tid, texte, boutons\)/)
  assert.ok(!/fetch\(/.test(tip), 'pas d appel direct')
  const relance = tranche(passage, 'async function relancerLots(', '\nasync function ')
  assert.match(relance, /await prevenir\(ctx, \[tid\]/)
  const prevenir = tranche(passage, 'async function prevenir(', '\nasync function ')
  assert.match(prevenir, /const r = await envoyer\(tid, texte, boutons\)/)
  // Le passage n'appelle Telegram que par telegram.ts.
  assert.ok(!/api\.telegram\.org/.test(passage))
  assert.match(passage, /import \{ appelTelegram, envoyer, lienDemandeAdhesion \} from '\.\/telegram'/)
})

bloc('passage : sonde d abord, sortie sans ban sous le plafond, simulee par defaut, alerte une fois', () => {
  const passage = lire('src/lib/liveclub/passage.ts')
  const iDepot = passage.indexOf("await etape('depots_perdus', () => tacheDepotsPerdus(ctx))")
  const iBot = passage.indexOf("await etape('bot_bloque', () => tacheBotBloque(ctx))")
  const iTips = passage.indexOf("await etape('tips', () => tacheTipsAccueil(ctx))")
  assert.ok(iDepot > 0 && iBot > iDepot && iTips > iBot, 'apres les autres sorties, avant les conseils')
  const t = tranche(passage, 'async function tacheBotBloque(', '// (w) Pseudos du registre')
  assert.match(t, /if \(!botBloqueActif\(\)\) \{\n\s+s\.coupe = true/)
  assert.match(t, /if \(ctx\.sortis\.has\(c\.telegramId\)\) continue/)
  assert.match(t, /const r = await appelTelegram\('sendChatAction', \{ chat_id: tid, action: 'typing' \}\)/)
  assert.match(t, /if \(classe === 'ok'\) \{\n\s+if \(await effacerBotBloque\(tid\)\)/)
  // La sonde passe avant chaque action (alerte, simulation, sortie).
  const traiter = tranche(t, 'async function traiterBotBloque(', 'async function alerteBotBloque(')
  const iAlerter = traiter.indexOf("if (d.action === 'alerter') {")
  const iSimule = traiter.indexOf('if (!sortiesBotBloqueActives()) {')
  const iSortir = traiter.indexOf("await sortir(ctx, tid, { geste: 'retrait', regle: 'bot_bloque', details })")
  assert.ok(iAlerter > 0 && iSimule > iAlerter && iSortir > iSimule)
  const sondes = [...traiter.matchAll(/const sonde = await sonderBotBloque\(ctx, tid\)/g)].map(m => m.index)
  assert.equal(sondes.length, 3)
  assert.ok(sondes[0] > iAlerter && sondes[0] < iSimule && sondes[1] > iSimule && sondes[1] < iSortir && sondes[2] < iSortir)
  assert.equal([...traiter.matchAll(/if \(sonde === 'debloque'\) return/g)].length, 3)
  assert.equal([...traiter.matchAll(/if \(sonde === 'inconnu'\) \{ s\.inconnus\+\+; return \}/g)].length, 3)
  // Simulee : une ligne 'simule' une fois par episode.
  assert.match(traiter, /geste: 'retrait', regle: 'bot_bloque', resultats: \['simule'\], telegramId: tid,\n\s+detail: \{ cle: 'episode', valeur: c\.depuis \}/)
  assert.match(traiter, /await tracer\(ctx, \{ geste: 'retrait', resultat: 'simule', regle: 'bot_bloque', details \}, \{ telegramId: tid \}\)/)
  assert.match(traiter, /if \(r === 'plafond'\) return/)
  // Proteges, absents, inconnus : rien.
  for (const a of ['inconnu', 'absent', 'proteger', 'sans_droit']) assert.match(traiter, new RegExp(`if \\(d\\.action === '${a}'\\) \\{ s\\.[a-z_]+\\+\\+; return \\}`))
  assert.match(traiter, /droit = await droitLiveClub\(tid\)/)
  assert.match(traiter, /abonnementsLiveClubParEmail\(email\)\)\.some\(abonnementOuvreLeGroupe\)/)
  // Aucun message au membre, jamais de ban.
  assert.ok(!/envoyer\(|prevenir\(/.test(traiter), 'aucun message au membre')
  assert.ok(!/banChatMember/.test(t.replace(/unbanChatMember/g, '')), 'jamais de ban')
  // L'alerte : reservee une fois par episode et par issue, marqueur [système].
  const alerte = tranche(t, 'async function alerteBotBloque(', null)
  assert.match(alerte, /cle: `liveclub:bot_bloque_alerte:\$\{tid\}:\$\{depuis\}:\$\{issue\}`/)
  assert.match(alerte, /alerterEquipeDepotPerdu\(texte, `bot-bloque-\$\{tid\}-\$\{issue\}`, MARQUEUR_ALERTE_BOT_BLOQUE\)/)
  const lots = lire('src/lib/liveclub/lots.ts')
  assert.match(lots, /export async function alerterEquipeDepotPerdu\(texte: string, id: string, marqueur: string = MARQUEUR_ALERTE_DEPOT\)/)
  assert.match(lots, /\{ role: 'user', content: marqueur, id \}/)
})

console.log(`\n${n} blocs ok`)
