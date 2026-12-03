// Verifie la connexion au cockpit par passkey (30/11), HORS LIGNE : une fausse
// base (challenges, passkeys, comptes, allowlist) et une fausse verification
// de signature. Aucun appel reseau, aucune base, aucun appel d'eval.
// Relit aussi les routes, le serveur, le middleware, la migration et les
// pages du cockpit, et compare la route du lien magique avec origin/master :
// son diff doit etre vide (le serveur du lien magique n'a gagne que des exports).
//
//   node scripts/verifier-passkey-cockpit.mjs
//
// Node 22 retire les types tout seul : les .ts sont importes tels quels.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  CHALLENGE_VALIDITE_MINUTES, CONNEXION_IP_HEURE, ECHECS_COMPTE_HEURE, MESSAGES, ORIGINES_COCKPIT_DEFAUT, PASSKEYS_MAX_PAR_COMPTE,
  RP_ID_DEFAUT, TYPE_JETON_SUPABASE, connecter, hmacChallenge, lireConfig, lireCorpsPasskey, lireIdAppareil, lireReponse,
  nomAppareil, optionsConnexion, optionsEnregistrement, verifierEnregistrement,
} from '../src/lib/passkey-pur.ts'
import { TYPE_JETON_SUPABASE as TYPE_LIEN } from '../src/lib/cockpit-lien-magique-pur.ts'

let n = 0
const blocs = []
const bloc = (nom, f) => blocs.push([nom, f])
const racine = fileURLToPath(new URL('..', import.meta.url))
const lire = chemin => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')
const INTERDITS = new RegExp(`[${[0x2014, 0x2013, 0x2026, 0x201c, 0x201d, 0x2018, 0x2019, 0xa0, 0x200b].map(x => String.fromCharCode(x)).join('')}]`)

const SECRET = 'secret-de-test-assez-long-pour-le-serveur-0123456789'
const BRICE = '22222222-3333-4444-5555-666666666666'
const MEL = '11111111-2222-3333-4444-555555555555'
const MEMBRE = '44444444-5555-6666-7777-888888888888' // un membre du site, hors allowlist
const ANIMATEUR = '55555555-6666-7777-8888-999999999999' // un compte du niveau animateur (cockpit_niveaux), hors allowlist (03/12)
// La regle du compte admis, la meme pour la passkey et le lien par email (4d43c6d, 30/11) : allowlist OU niveau animateur.
const AUTORISE_SQL = "(exists (select 1 from public.cockpit_allowlist a where a.user_id = u.id) or exists (select 1 from public.cockpit_niveaux n where n.user_id = u.id and n.niveau = 'animateur')) as autorise"
const CONFIG = { rpId: 'aoknowledge.com', origines: ['https://cockpit.aoknowledge.com'] }
const b64 = s => Buffer.from(s, 'utf8').toString('base64url')

/** Une fausse reponse de navigateur pour ce challenge et cette cle. */
function reponseNav({ credentialId, challenge, type = 'webauthn.get', userHandle, signature = 'bonne' }) {
  const clientDataJSON = b64(JSON.stringify({ type, challenge, origin: 'https://cockpit.aoknowledge.com' }))
  return {
    id: credentialId, rawId: credentialId, type: 'public-key',
    response: { clientDataJSON, authenticatorData: 'AAAA', signature, ...(userHandle ? { userHandle: b64(userHandle) } : {}) },
    clientExtensionResults: {},
  }
}

/** La fausse base : comme Postgres, l'horloge est celle de la base. */
function fausseBase() {
  const b = {
    maintenant: Date.now(),
    challenges: [], // { id, ceremonie, challengeHmac, ipHmac, profileId, expire, utilise, issue }
    passkeys: [], // { id, profileId, credentialId, clePublique, compteur, transports, nom }
    comptes: new Map([
      [BRICE, { email: 'brice@exemple.fr', autorise: true }],
      [MEL, { email: 'mel@exemple.fr', autorise: true }],
      [MEMBRE, { email: 'membre@exemple.fr', autorise: false }],
      [ANIMATEUR, { email: 'animateur@exemple.fr', autorise: true }], // autorise = allowlist OU niveau animateur
    ]),
    lecturesCompte: 0,
    jetons: 0,
    journal: [],
  }
  let seqC = 0
  let seqP = 0
  b.tx = {
    async compterIp(ipHmac) {
      const h = b.maintenant - 3600_000
      const l = b.challenges.filter(c => c.issue !== 'limite')
      return {
        ipHeure: l.filter(c => c.ipHmac === ipHmac && c.ceremonie === 'connexion' && c.cree > h).length,
        ipJour: l.filter(c => c.ipHmac === ipHmac && c.ceremonie === 'connexion').length,
        totalHeure: l.filter(c => c.cree > h).length,
      }
    },
    async consigner(l) {
      b.challenges.push({
        id: ++seqC, cree: b.maintenant, ceremonie: l.ceremonie, challengeHmac: l.challengeHmac, ipHmac: l.ipHmac, profileId: l.profileId,
        expire: l.validiteMinutes === null ? null : b.maintenant + l.validiteMinutes * 60_000, utilise: null, issue: l.issue,
      })
    },
    async compterCompte(profileId) {
      const h = b.maintenant - 3600_000
      return {
        enregistrementsHeure: b.challenges.filter(c => c.profileId === profileId && c.ceremonie === 'enregistrement' && c.issue !== 'limite' && c.cree > h).length,
        passkeys: b.passkeys.filter(k => k.profileId === profileId).length,
        totalHeure: b.challenges.filter(c => c.issue !== 'limite' && c.cree > h).length,
      }
    },
    async existantes(profileId) {
      return b.passkeys.filter(k => k.profileId === profileId).map(k => ({ credentialId: k.credentialId, transports: k.transports }))
    },
    async identite(profileId) {
      const c = b.comptes.get(profileId)
      return c ? { email: c.email } : null
    },
  }
  // Atomique : JS ne rend la main qu'aux await, et ce bloc n'en a pas.
  b.consommer = async (challengeHmac, ceremonie, profileId) => {
    const c = b.challenges.find(x => x.challengeHmac === challengeHmac)
    if (c && c.ceremonie === ceremonie && c.issue === 'emis' && c.utilise === null && c.expire > b.maintenant
      && (profileId === null || c.profileId === profileId)) {
      c.utilise = b.maintenant
      return { etat: 'ok', id: c.id, profileId: c.profileId }
    }
    if (!c) return { etat: 'inconnu' }
    return { etat: c.utilise !== null ? 'utilise' : 'expire' }
  }
  b.issue = async (id, issue, profileId, passkeyId) => {
    const c = b.challenges.find(x => x.id === id)
    c.issue = issue
    if (profileId) c.profileId = profileId
    c.passkeyId = passkeyId
  }
  b.ajouterCle = (profileId, credentialId) => {
    const k = { id: ++seqP, profileId, credentialId, clePublique: new Uint8Array([1, 2, 3]), compteur: 0, transports: ['internal'], nom: 'iPhone' }
    b.passkeys.push(k)
    return k
  }
  b.portsOptions = () => ({
    secret: SECRET,
    dansVerrou: async (_cle, f) => f(b.tx),
    generer: async () => {
      const challenge = b64(`challenge-${Math.random()}-${Date.now()}-assez-long`)
      return { options: { challenge, rpId: CONFIG.rpId }, challenge }
    },
    journal: l => b.journal.push(l),
    codeErreur: e => (e instanceof Error ? e.name : 'erreur'),
  })
  b.portsConnexion = (extra = {}) => ({
    secret: SECRET,
    config: CONFIG,
    consommer: b.consommer,
    passkey: async credentialId => b.passkeys.find(k => k.credentialId === credentialId) ?? null,
    echecsCompteHeure: async profileId => b.challenges.filter(c =>
      c.profileId === profileId && c.ceremonie === 'connexion' && ['signature', 'hors_allowlist', 'compte'].includes(c.issue)).length,
    verifier: async ({ reponse, passkey }) =>
      reponse.response.signature === 'bonne' ? { ok: true, compteur: passkey.compteur + 1 } : { ok: false, raison: 'test' },
    compte: async profileId => {
      b.lecturesCompte++
      const c = b.comptes.get(profileId)
      return c ? { autorise: c.autorise, emailConnexion: c.email } : null
    },
    marquerUtilisee: async (id, compteur) => { b.passkeys.find(k => k.id === id).compteur = compteur },
    issue: b.issue,
    genererJeton: async email => {
      b.jetons++
      const id = [...b.comptes].find(([, c]) => c.email === email)?.[0]
      return id ? { ok: true, userId: id, tokenHash: `hash-${b.jetons}`, type: 'recovery' } : { ok: false, erreur: 'inconnu' }
    },
    journal: l => b.journal.push(l),
    codeErreur: e => (e instanceof Error ? e.name : 'erreur'),
    ...extra,
  })
  return b
}

/** Un challenge de connexion emis par la route d'options. */
async function challengeConnexion(b, ip = '203.0.113.7') {
  const r = await optionsConnexion(ip, b.portsOptions())
  assert.equal(r.status, 200, JSON.stringify(r.corps))
  return r.corps.options.challenge
}

// ---------------------------------------------------------------------------

bloc('config : rpID aoknowledge.com, origines sous ce domaine seulement', () => {
  assert.equal(RP_ID_DEFAUT, 'aoknowledge.com')
  assert.deepEqual(ORIGINES_COCKPIT_DEFAUT, ['https://cockpit.aoknowledge.com'])
  assert.deepEqual(lireConfig({}, ORIGINES_COCKPIT_DEFAUT), { rpId: 'aoknowledge.com', origines: ['https://cockpit.aoknowledge.com'] })
  const c = lireConfig({ origines: 'https://cockpit.aoknowledge.com, https://evil.com, http://cockpit.aoknowledge.com, https://academie.aoknowledge.com/x, https://aoknowledge.com.evil.com' }, [])
  assert.deepEqual(c.origines, ['https://cockpit.aoknowledge.com'], 'hors domaine, http, chemin, faux suffixe : ecartes')
  assert.deepEqual(lireConfig({ rpId: 'localhost', origines: 'http://localhost:5370' }, []), { rpId: 'localhost', origines: ['http://localhost:5370'] })
  assert.equal(lireConfig({ origines: 'https://evil.com' }, []), null, 'aucune origine valable : 503 config')
  assert.equal(lireConfig({ rpId: 'pas un hote' }, ORIGINES_COCKPIT_DEFAUT), null)
  assert.equal(TYPE_JETON_SUPABASE, TYPE_LIEN, 'meme type de jeton que le lien magique')
})

bloc('options de connexion : challenge en HMAC seulement, 5 minutes, cadence par IP', async () => {
  const b = fausseBase()
  const ch = await challengeConnexion(b)
  const l = b.challenges.at(-1)
  assert.equal(l.challengeHmac, hmacChallenge(SECRET, ch))
  assert.ok(!JSON.stringify(b.challenges).includes(ch), 'jamais le challenge en clair')
  assert.ok(!JSON.stringify(b.challenges).includes('203.0.113.7'), "jamais l'IP en clair")
  assert.equal(l.expire - l.cree, CHALLENGE_VALIDITE_MINUTES * 60_000)
  for (let i = 1; i < CONNEXION_IP_HEURE; i++) await challengeConnexion(b)
  const r = await optionsConnexion('203.0.113.7', b.portsOptions())
  assert.equal(r.status, 429)
  assert.equal(b.challenges.at(-1).issue, 'limite')
  assert.equal((await optionsConnexion('198.51.100.1', b.portsOptions())).status, 200, 'une autre IP passe')
})

bloc('un challenge ne sert qu une fois (meme en deux envois simultanes)', async () => {
  const b = fausseBase()
  const k = b.ajouterCle(BRICE, 'cle-brice-0123456789')
  const ch = await challengeConnexion(b)
  const rep = reponseNav({ credentialId: k.credentialId, challenge: ch, userHandle: BRICE })
  const r1 = await connecter(rep, b.portsConnexion())
  assert.equal(r1.status, 200, JSON.stringify(r1.corps))
  assert.equal(r1.corps.type, 'recovery')
  const r2 = await connecter(rep, b.portsConnexion())
  assert.equal(r2.status, 410, 'rejeu refuse')
  assert.equal(b.jetons, 1, 'un seul jeton genere')

  const ch2 = await challengeConnexion(b)
  const rep2 = reponseNav({ credentialId: k.credentialId, challenge: ch2 })
  const [a, c] = await Promise.all([connecter(rep2, b.portsConnexion()), connecter(rep2, b.portsConnexion())])
  assert.deepEqual([a.status, c.status].sort(), [200, 410])

  const inconnu = reponseNav({ credentialId: k.credentialId, challenge: b64('challenge-jamais-emis-0123456789') })
  assert.equal((await connecter(inconnu, b.portsConnexion())).status, 410)

  const ch3 = await challengeConnexion(b)
  b.maintenant += (CHALLENGE_VALIDITE_MINUTES * 60 + 1) * 1000
  assert.equal((await connecter(reponseNav({ credentialId: k.credentialId, challenge: ch3 }), b.portsConnexion())).status, 410, 'expire')

  // Un challenge de connexion ne sert pas a un enregistrement, et inversement.
  const ch4 = await challengeConnexion(b)
  assert.equal((await b.consommer(hmacChallenge(SECRET, ch4), 'enregistrement', BRICE)).etat, 'expire')
})

bloc("l'allowlist est relue a CHAQUE connexion, apres la signature", async () => {
  const b = fausseBase()
  const k = b.ajouterCle(BRICE, 'cle-brice-0123456789')
  const ok = await connecter(reponseNav({ credentialId: k.credentialId, challenge: await challengeConnexion(b) }), b.portsConnexion())
  assert.equal(ok.status, 200)
  assert.equal(b.lecturesCompte, 1)
  b.comptes.get(BRICE).autorise = false // sorti de cockpit_allowlist
  const r = await connecter(reponseNav({ credentialId: k.credentialId, challenge: await challengeConnexion(b) }), b.portsConnexion())
  assert.equal(r.status, 403)
  assert.equal(r.corps.erreur, 'refuse')
  assert.equal(b.lecturesCompte, 2, 'compte relu a la deuxieme connexion')
  assert.equal(b.jetons, 1, 'aucun jeton pour un compte sorti')
  assert.equal(b.challenges.at(-1).issue, 'hors_allowlist')

  // Un membre hors allowlist avec une cle (enregistree un jour ailleurs) : refuse.
  const km = b.ajouterCle(MEMBRE, 'cle-membre-0123456789')
  const rm = await connecter(reponseNav({ credentialId: km.credentialId, challenge: await challengeConnexion(b) }), b.portsConnexion())
  assert.equal(rm.status, 403)

  // Mauvaise signature : refus AVANT la lecture du compte (rien ne dit si le compte est autorise).
  const avant = b.lecturesCompte
  const rs = await connecter(reponseNav({ credentialId: km.credentialId, challenge: await challengeConnexion(b), signature: 'fausse' }), b.portsConnexion())
  assert.equal(rs.status, 401)
  assert.equal(b.lecturesCompte, avant)
})

bloc('cle inconnue, userHandle d un autre compte, jeton d un autre compte, echecs en serie', async () => {
  const b = fausseBase()
  const r = await connecter(reponseNav({ credentialId: 'cle-jamais-vue-0123456789', challenge: await challengeConnexion(b) }), b.portsConnexion())
  assert.equal(r.status, 404)
  assert.equal(r.corps.message, "Cet appareil n'est pas enregistré. Connectez-vous par email, puis enregistrez-le.")
  assert.equal(MESSAGES.inconnue, r.corps.message)

  const k = b.ajouterCle(MEL, 'cle-mel-0123456789abc')
  const rh = await connecter(reponseNav({ credentialId: k.credentialId, challenge: await challengeConnexion(b), userHandle: BRICE }), b.portsConnexion())
  assert.equal(rh.status, 401)

  const rj = await connecter(reponseNav({ credentialId: k.credentialId, challenge: await challengeConnexion(b) }),
    b.portsConnexion({ genererJeton: async () => ({ ok: true, userId: BRICE, tokenHash: 'h', type: 'recovery' }) }))
  assert.equal(rj.status, 502, 'jeton d un autre compte jamais rendu')

  for (let i = 0; i < ECHECS_COMPTE_HEURE; i++) {
    await connecter(reponseNav({ credentialId: k.credentialId, challenge: await challengeConnexion(b, `198.51.100.${i}`), signature: 'fausse' }), b.portsConnexion())
  }
  const rl = await connecter(reponseNav({ credentialId: k.credentialId, challenge: await challengeConnexion(b, '192.0.2.1') }), b.portsConnexion())
  assert.equal(rl.status, 429, 'trop d echecs pour ce compte : passer par l email')
  assert.ok(!b.journal.join('\n').includes('hash-'), 'jamais le token_hash dans le journal')
})

bloc('enregistrement : challenge lie au compte, plafond, doublon, nom', async () => {
  const b = fausseBase()
  const ports = {
    ...b.portsOptions(),
    generer: async ({ profileId }) => {
      const challenge = b64(`challenge-enr-${profileId}-${Math.random()}`)
      return { options: { challenge }, challenge }
    },
  }
  const o = await optionsEnregistrement(BRICE, '203.0.113.7', ports)
  assert.equal(o.status, 200)
  const ch = o.corps.options.challenge
  const verif = {
    secret: SECRET, config: CONFIG, consommer: b.consommer,
    verifier: async ({ reponse }) => ({ ok: true, cle: { credentialId: reponse.id, clePublique: new Uint8Array([9]), compteur: 0, transports: ['internal'], multiAppareils: true, sauvegardee: true } }),
    compterPasskeys: async id => b.passkeys.filter(k => k.profileId === id).length,
    inserer: async (id, cle, nom) => {
      if (b.passkeys.some(k => k.credentialId === cle.credentialId)) return { ok: false, doublon: true }
      const k = b.ajouterCle(id, cle.credentialId)
      k.nom = nom
      return { ok: true, id: k.id }
    },
    issue: (id, issue, passkeyId) => b.issue(id, issue, null, passkeyId),
    journal: l => b.journal.push(l), codeErreur: () => 'erreur',
  }
  const rep = reponseNav({ credentialId: 'nouvelle-cle-0123456789', challenge: ch, type: 'webauthn.create' })
  // Le challenge de Brice ne sert pas a Mel.
  assert.equal((await verifierEnregistrement(MEL, { reponse: rep }, null, verif)).status, 410)
  const r = await verifierEnregistrement(BRICE, { reponse: rep, nom: '  Mon   iPhone\u0007 ' }, null, verif)
  assert.equal(r.status, 200, JSON.stringify(r.corps))
  assert.equal(r.corps.appareil.nom, 'Mon iPhone')
  assert.equal((await verifierEnregistrement(BRICE, { reponse: rep }, null, verif)).status, 410, 'challenge deja servi')
  const o2 = await optionsEnregistrement(BRICE, null, ports)
  const r2 = await verifierEnregistrement(BRICE, { reponse: reponseNav({ credentialId: 'nouvelle-cle-0123456789', challenge: o2.corps.options.challenge, type: 'webauthn.create' }) }, null, verif)
  assert.equal(r2.status, 409, 'doublon')
  // Une reponse de connexion ne sert pas a enregistrer.
  assert.equal((await verifierEnregistrement(BRICE, { reponse: reponseNav({ credentialId: 'x-0123456789abcdef', challenge: ch }) }, null, verif)).status, 400)
  while (b.passkeys.filter(k => k.profileId === MEL).length < PASSKEYS_MAX_PAR_COMPTE) b.ajouterCle(MEL, `cle-mel-${b.passkeys.length}-0123456789`)
  assert.equal((await optionsEnregistrement(MEL, null, ports)).status, 409, 'plein')
})

bloc('animateur (cockpit_niveaux, hors allowlist) : enregistre son appareil, se connecte ; compte hors liste refuse', async () => {
  const b = fausseBase()
  const ports = {
    ...b.portsOptions(),
    generer: async ({ profileId }) => {
      const challenge = b64(`challenge-enr-${profileId}-${Math.random()}`)
      return { options: { challenge }, challenge }
    },
  }
  const verif = {
    secret: SECRET, config: CONFIG, consommer: b.consommer,
    verifier: async ({ reponse }) => ({ ok: true, cle: { credentialId: reponse.id, clePublique: new Uint8Array([9]), compteur: 0, transports: ['internal'], multiAppareils: true, sauvegardee: true } }),
    compterPasskeys: async id => b.passkeys.filter(k => k.profileId === id).length,
    inserer: async (id, cle, nom) => {
      if (b.passkeys.some(k => k.credentialId === cle.credentialId)) return { ok: false, doublon: true }
      const k = b.ajouterCle(id, cle.credentialId)
      k.nom = nom
      return { ok: true, id: k.id }
    },
    issue: (id, issue, passkeyId) => b.issue(id, issue, null, passkeyId),
    journal: l => b.journal.push(l), codeErreur: () => 'erreur',
  }
  // Enregistrement : le compte de la session (la garde l'a admis), sa cle a son profil.
  const o = await optionsEnregistrement(ANIMATEUR, '203.0.113.9', ports)
  assert.equal(o.status, 200, JSON.stringify(o.corps))
  const cle = 'cle-animateur-0123456789'
  const r = await verifierEnregistrement(ANIMATEUR, { reponse: reponseNav({ credentialId: cle, challenge: o.corps.options.challenge, type: 'webauthn.create' }), nom: 'Telephone' }, null, verif)
  assert.equal(r.status, 200, JSON.stringify(r.corps))
  assert.deepEqual(b.passkeys.filter(k => k.credentialId === cle).map(k => k.profileId), [ANIMATEUR])

  // Connexion : admis comme un compte de l'allowlist, le jeton est le sien.
  const ok = await connecter(reponseNav({ credentialId: cle, challenge: await challengeConnexion(b) }), b.portsConnexion())
  assert.equal(ok.status, 200, JSON.stringify(ok.corps))
  assert.equal(b.jetons, 1)

  // Sorti du niveau (et pas dans l'allowlist) : sa cle ne l'ouvre plus.
  b.comptes.get(ANIMATEUR).autorise = false
  const refus = await connecter(reponseNav({ credentialId: cle, challenge: await challengeConnexion(b) }), b.portsConnexion())
  assert.equal(refus.status, 403)
  assert.equal(refus.corps.erreur, 'refuse')
  assert.equal(b.jetons, 1, 'aucun jeton pour un compte sorti')

  // Un compte hors liste (ni allowlist ni niveau) avec une cle : refuse.
  const km = b.ajouterCle(MEMBRE, 'cle-membre-anim-0123456789')
  const rm = await connecter(reponseNav({ credentialId: km.credentialId, challenge: await challengeConnexion(b) }), b.portsConnexion())
  assert.equal(rm.status, 403)
  assert.equal(b.jetons, 1)
})

bloc('garde des routes passkey (enregistrement, appareils) : allowlist OU niveau animateur, rien de plus', () => {
  const g = lire('src/lib/passkey-garde.ts')
  const code = g.split('\n').filter(l => !l.trim().startsWith('//')).join('\n')
  assert.match(code, /select 1 as ok from public\.cockpit_allowlist where user_id = \$\{userId\}::uuid\s+union all\s+select 1 as ok from public\.cockpit_niveaux where user_id = \$\{userId\}::uuid and niveau = 'animateur'\s+limit 1/)
  assert.deepEqual([...code.matchAll(/\bfrom (public\.\w+)/g)].map(m => m[1]), ['public.cockpit_allowlist', 'public.cockpit_niveaux'], 'la garde ne lit que ces deux tables')
  assert.match(code, /if \(!userId\) return \{ ok: false, reponse: NextResponse\.json\(\{ error: 'Unauthorized' \}, \{ status: 401/, 'sans session : 401')
  assert.match(code, /if \(r\.length === 0\) return \{ ok: false, reponse: NextResponse\.json\(\{ error: 'R.serv. au cockpit' \}, \{ status: 403/, 'hors liste : 403')
  assert.match(code, /status: 503/)
  // La meme regle que la connexion par passkey et le lien par email.
  for (const f of ['src/lib/passkey.ts', 'src/lib/cockpit-lien-magique.ts']) assert.ok(lire(f).includes(AUTORISE_SQL), `regle du compte dans ${f}`)
  // Seules les trois routes passkey sous session l'utilisent ; gardeCockpit (toutes les autres routes) inchange.
  const usages = execFileSync('git', ['-C', racine, 'grep', '-l', '--untracked', 'gardePasskeyCockpit', '--', 'src'], { encoding: 'utf8' }).trim().split('\n').sort()
  assert.deepEqual(usages, [
    'src/app/api/cockpit/passkey/appareils/route.ts',
    'src/app/api/cockpit/passkey/enregistrement/options/route.ts',
    'src/app/api/cockpit/passkey/enregistrement/route.ts',
    'src/lib/passkey-garde.ts',
  ])
  assert.equal(execFileSync('git', ['-C', racine, 'diff', 'origin/master', '--', 'src/lib/besoins/garde.ts'], { encoding: 'utf8' }), '', 'gardeCockpit inchange')
  assert.ok(!INTERDITS.test(g))
})

bloc('lectures : reponse, nom, identifiant, corps', () => {
  assert.equal(lireReponse(null), null)
  assert.equal(lireReponse({ id: 'court', rawId: 'court', type: 'public-key', response: {} }), null)
  const ok = reponseNav({ credentialId: 'cle-0123456789abcdef', challenge: b64('challenge-0123456789') })
  assert.equal(lireReponse({ ...ok, rawId: 'autre-0123456789abcd' }), null, 'rawId different')
  assert.equal(lireReponse({ ...ok, response: { ...ok.response, clientDataJSON: 'pas du json!' } }), null)
  assert.equal(lireReponse(ok).typeClient, 'webauthn.get')
  assert.equal(nomAppareil('', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), 'iPhone')
  assert.equal(nomAppareil(undefined, 'Mozilla/5.0 (Linux; Android 15)'), 'Téléphone Android')
  assert.equal(nomAppareil('x'.repeat(200), null).length, 60)
  assert.equal(lireIdAppareil('12'), 12)
  assert.equal(lireIdAppareil(-1), null)
  assert.equal(lireIdAppareil('1 or 1=1'), null)
  assert.equal(lireCorpsPasskey('x'.repeat(20000)), null)
  assert.deepEqual(lireCorpsPasskey('{"a":1}'), { a: 1 })
})

bloc('la route du lien magique n a pas change (diff avec origin/master)', () => {
  const diff = (...chemins) => execFileSync('git', ['-C', racine, 'diff', 'origin/master', '--', ...chemins], { encoding: 'utf8' })
  assert.equal(diff('src/app/api/cockpit/lien-magique', 'src/lib/cockpit-lien-magique-pur.ts'), '', 'routes et regles du lien magique intactes')
  // Le serveur : des exports et une fonction extraite (genererJetonConnexion), rien d'autre.
  const d = diff('src/lib/cockpit-lien-magique.ts').split('\n').filter(l => /^[+-][^+-]/.test(l) || /^[+-]$/.test(l))
  const norm = l => l.slice(1).trim().replace(/^export /, '')
  const retirees = d.filter(l => l.startsWith('-')).map(norm)
  const ajoutees = d.filter(l => l.startsWith('+')).map(norm)
  for (const l of retirees) assert.ok(ajoutees.includes(l), `ligne retiree sans equivalent : ${l}`)
  const nouvelles = ajoutees.filter(l => !retirees.includes(l))
  const permises = [/^$/, /^\/\*\* \(30\/11\)/, /^(async )?function genererJetonConnexion\(/, /^return genererJetonConnexion\(client, emailConnexion\)$/, /^},?$/, /^\}\)$/]
  for (const l of nouvelles) assert.ok(permises.some(re => re.test(l)), `ligne ajoutee inattendue : ${l}`)
  const s = lire('src/lib/cockpit-lien-magique.ts')
  assert.match(s, /export function secretServeur\(\)/)
  assert.match(s, /export function clientAdmin\(\)/)
  assert.match(s, /generateLink\(\{ type: TYPE_JETON_SUPABASE, email: emailConnexion \}\)/)
})

bloc('serveur et routes : allowlist, interrupteur a part, sessions', () => {
  const s = lire('src/lib/passkey.ts')
  assert.ok(s.includes(AUTORISE_SQL), 'compte relu a chaque connexion : allowlist OU niveau animateur')
  assert.match(s, /genererJeton: email => genererJetonConnexion\(client, email\)/, 'le meme chemin que le lien magique')
  assert.match(s, /process\.env\.COCKPIT_PASSKEY\b/)
  assert.ok(!/COCKPIT_LIEN_MAGIQUE/.test(s), 'la passkey coupee laisse le lien magique')
  assert.match(s, /utilise_le is null and expire_le > now\(\)/)
  assert.match(s, /requireUserVerification: true/)
  assert.match(s, /residentKey: 'required', userVerification: 'required'/)
  assert.match(s, /where id = \$\{id\}::bigint and profile_id = \$\{profileId\}::uuid/, 'retrait limite au compte connecte')
  const mw = lire('middleware.ts')
  assert.match(mw, /pathname === '\/api\/cockpit\/passkey\/connexion\/options'/)
  assert.match(mw, /pathname === '\/api\/cockpit\/passkey\/connexion'/)
  assert.ok(!/'\/api\/cockpit\/passkey'/.test(mw) && !/'\/api\/cockpit\/passkey\/'/.test(mw), 'pas de prefixe public')
  for (const r of ['enregistrement/options', 'enregistrement', 'appareils']) {
    const t = lire(`src/app/api/cockpit/passkey/${r}/route.ts`)
    assert.match(t, /await gardePasskeyCockpit\(req/, `${r} : session Cockpit ou niveau animateur`)
    assert.ok(!/gardeCockpit\b/.test(t), `${r} : plus de gardeCockpit`)
  }
  assert.match(lire('src/app/api/cockpit/passkey/connexion/route.ts'), /connexionCockpit\(corps\?\.reponse\)/)
  for (const f of ['src/lib/passkey.ts', 'src/lib/passkey-pur.ts', 'src/lib/passkey-garde.ts', 'src/app/api/cockpit/passkey/connexion/route.ts', 'src/app/api/cockpit/passkey/appareils/route.ts']) {
    assert.ok(!INTERDITS.test(lire(f)), `caractere interdit dans ${f}`)
  }
})

bloc('migration : tables fermees, profil commun, HMAC seulement', () => {
  let sql
  try {
    sql = lire('../../sites/Aoknowledgecom/supabase/migrations/20261130120000_aok_passkeys.sql')
  } catch {
    console.log('    (migration absente a cote : bloc saute)')
    return
  }
  const commentaires = sql.split('\n').filter(l => l.trim().startsWith('--'))
  assert.equal(commentaires.filter(l => l.includes(';')).length, 0, 'point-virgule dans un commentaire')
  const code = sql.split('\n').filter(l => !l.trim().startsWith('--')).join('\n')
  assert.match(code, /profile_id\s+uuid\s+not null references public\.profiles \(id\) on delete cascade/)
  for (const ordre of code.split(';')) {
    if (/\b(alter|drop|create|grant|revoke|insert|update|delete|truncate)\b/i.test(ordre) && !/^\s*comment on table/i.test(ordre)) {
      assert.ok(!/cockpit_allowlist/.test(ordre), `aucun changement a cockpit_allowlist : ${ordre.trim().slice(0, 80)}`)
    }
  }
  for (const t of ['aok_passkeys', 'aok_passkey_challenges']) {
    assert.match(code, new RegExp(`alter table public\\.${t} force row level security`))
    assert.match(code, new RegExp(`revoke all on table public\\.${t} from anon, authenticated`))
  }
  assert.ok(!/grant /.test(code) && !/create policy/.test(code))
  assert.match(code, /create unique index if not exists aok_passkeys_credential_idx/)
  assert.match(code, /aok_passkey_challenges_ip_idx/)
  assert.ok(!INTERDITS.test(sql))
})

bloc('cockpit : bouton passkey au-dessus du lien par mail, lien par mail inchange', () => {
  let login, lib
  try {
    login = readFileSync(new URL('../../cockpit/src/pages/LoginPage.tsx', import.meta.url), 'utf8')
    lib = readFileSync(new URL('../../cockpit/src/lib/passkey.ts', import.meta.url), 'utf8')
  } catch {
    console.log('    (cockpit absent a cote : bloc saute)')
    return
  }
  assert.ok(login.indexOf('Se connecter avec une passkey') > 0)
  assert.ok(login.indexOf('Se connecter avec une passkey') < login.indexOf('<form onSubmit={envoyerLien}'), 'bouton au-dessus du champ email')
  assert.match(login, /demanderLien\(adresse\)/)
  assert.match(login, /shouldCreateUser: false/)
  assert.match(login, /useState\(passkeyDisponible\)/)
  assert.match(login, /\{avecPasskey && \(/, 'pas de bouton sans WebAuthn')
  assert.match(lib, /return browserSupportsWebAuthn\(\)/)
  assert.match(lib, /verifyOtp\(\{ token_hash: /)
  assert.ok(!/service_role|SERVICE_ROLE/i.test(lib + login))
  assert.ok(!INTERDITS.test(lib))
})

for (const [nom, f] of blocs) {
  await f()
  n++
  console.log(`ok  ${nom}`)
}
console.log(`\n${n} blocs ok`)
