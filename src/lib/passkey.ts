// Connexion par passkey (WebAuthn) au cockpit (30/11/2026) : la partie serveur.
// Regles et deroule : passkey-pur.ts. Routes : /api/cockpit/passkey/*.
// Migration : 20261130120000_aok_passkeys.sql (tables aok_passkeys et
// aok_passkey_challenges, serveur seul). Bibliotheque : @simplewebauthn/server.
//
// Variables (aucune obligatoire, aucun secret neuf) :
// - SUPABASE_SERVICE_ROLE_KEY : deja posee (HMAC, generateLink), comme le lien magique.
// - COCKPIT_PASSKEY=off (facultative) : coupe toutes les routes passkey (503).
//   Le lien magique n'en depend pas et continue de marcher.
// - AOK_PASSKEY_RP_ID (facultative) : aoknowledge.com par defaut. En local : localhost.
// - COCKPIT_PASSKEY_ORIGINES (facultative) : origines acceptees, separees par
//   des virgules ; https://cockpit.aoknowledge.com par defaut. En local :
//   http://localhost:5370 (avec AOK_PASSKEY_RP_ID=localhost).
//
// Jamais le challenge, l'IP ni le token_hash dans un log.

import type { Prisma } from '@prisma/client'
import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type AuthenticatorTransport, type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import { prisma } from '@/lib/db'
import { relationAbsente } from '@/lib/liveclub/pur'
import { clientAdmin, genererJetonConnexion, secretServeur } from '@/lib/cockpit-lien-magique'
import type { Reponse } from '@/lib/cockpit-lien-magique-pur'
import {
  JOURNAL_JOURS, ORIGINES_COCKPIT_DEFAUT, RP_NOM, connecter, lireConfig, lireIdAppareil, optionsConnexion,
  optionsEnregistrement, verifierEnregistrement,
  type Ceremonie, type ChallengeConsomme, type CleVerifiee, type CompteursIp, type ConfigWebAuthn, type Issue,
  type LigneDemande, type PasskeyStockee, type TxOptions, type TxOptionsEnregistrement,
} from '@/lib/passkey-pur'

const PREFIXE = '[cockpit/passkey]'
const APP = 'cockpit'

/** L'interrupteur : COCKPIT_PASSKEY=off coupe les routes passkey, pas le lien magique. */
export const passkeyCoupee = () => /^(off|non|0|false)$/i.test(process.env.COCKPIT_PASSKEY?.trim() ?? '')

const journal = (ligne: string) => console.info(`${PREFIXE} ${ligne}`)

function codeErreur(err: unknown): string {
  if (relationAbsente(err)) return 'table absente (migration 20261130120000)'
  const e = (err && typeof err === 'object' ? err : {}) as { code?: unknown; meta?: { code?: unknown } }
  const codes = [e.code, e.meta?.code].filter((x): x is string => typeof x === 'string')
  return codes.length ? codes.join('/') : err instanceof Error ? err.name : 'erreur'
}

const COUPE: Reponse = { status: 503, corps: { ok: false, erreur: 'coupe', message: 'La connexion par passkey est coupée pour le moment. Connectez-vous par email.' } }
const CONFIG: Reponse = { status: 503, corps: { ok: false, erreur: 'config', message: 'La connexion par passkey ne répond pas pour le moment. Connectez-vous par email.' } }

function config(): ConfigWebAuthn | null {
  return lireConfig({ rpId: process.env.AOK_PASSKEY_RP_ID, origines: process.env.COCKPIT_PASSKEY_ORIGINES }, ORIGINES_COCKPIT_DEFAUT)
}

/** Tout ce qu'il faut pour une route passkey, ou la reponse 503. */
function prerequis(): { ok: true; secret: string; config: ConfigWebAuthn } | { ok: false; reponse: Reponse } {
  if (passkeyCoupee()) return { ok: false, reponse: COUPE }
  const secret = secretServeur()
  const c = config()
  if (!secret || !c) {
    console.warn(`${PREFIXE} config incomplete : ${!secret ? 'SUPABASE_SERVICE_ROLE_KEY ' : ''}${!c ? 'AOK_PASSKEY_RP_ID ou COCKPIT_PASSKEY_ORIGINES' : ''}`.trim())
    return { ok: false, reponse: CONFIG }
  }
  return { ok: true, secret, config: c }
}

// ---------------------------------------------------------------------------
// Base
// ---------------------------------------------------------------------------

const txOptions = (tx: Prisma.TransactionClient): TxOptions => ({
  async compterIp(ipHmac): Promise<CompteursIp> {
    const l = (await tx.$queryRaw<{ ip_heure: number; ip_jour: number; total_heure: number }[]>`
      select
        count(*) filter (where c.ip_hmac = ${ipHmac} and c.ceremonie = 'connexion' and c.cree_le > now() - interval '1 hour')::int as ip_heure,
        count(*) filter (where c.ip_hmac = ${ipHmac} and c.ceremonie = 'connexion')::int as ip_jour,
        (select count(*) from public.aok_passkey_challenges t
          where t.cree_le > now() - interval '1 hour' and t.issue <> 'limite')::int as total_heure
      from public.aok_passkey_challenges c
      where c.ip_hmac = ${ipHmac} and c.issue <> 'limite' and c.cree_le > now() - interval '1 day'`)[0]
    if (!l) throw new Error('compteurs illisibles')
    return { ipHeure: l.ip_heure, ipJour: l.ip_jour, totalHeure: l.total_heure }
  },
  async consigner(l: LigneDemande) {
    await tx.$executeRaw`
      insert into public.aok_passkey_challenges (app, ceremonie, challenge_hmac, ip_hmac, profile_id, expire_le, issue)
      values (
        ${APP}, ${l.ceremonie}, ${l.challengeHmac}, ${l.ipHmac}, ${l.profileId}::uuid,
        case when ${l.validiteMinutes}::int is null then null else now() + make_interval(mins => ${l.validiteMinutes}::int) end,
        ${l.issue})`
    await tx.$executeRaw`
      delete from public.aok_passkey_challenges where cree_le < now() - make_interval(days => ${JOURNAL_JOURS}::int)`
  },
})

const txOptionsEnregistrement = (tx: Prisma.TransactionClient): TxOptionsEnregistrement => ({
  ...txOptions(tx),
  async compterCompte(profileId) {
    const l = (await tx.$queryRaw<{ enregistrements: number; passkeys: number; total: number }[]>`
      select
        (select count(*) from public.aok_passkey_challenges c
          where c.profile_id = ${profileId}::uuid and c.ceremonie = 'enregistrement' and c.issue <> 'limite'
            and c.cree_le > now() - interval '1 hour')::int as enregistrements,
        (select count(*) from public.aok_passkeys k where k.profile_id = ${profileId}::uuid)::int as passkeys,
        (select count(*) from public.aok_passkey_challenges t
          where t.cree_le > now() - interval '1 hour' and t.issue <> 'limite')::int as total`)[0]
    if (!l) throw new Error('compteurs illisibles')
    return { enregistrementsHeure: l.enregistrements, passkeys: l.passkeys, totalHeure: l.total }
  },
  async existantes(profileId) {
    const l = await tx.$queryRaw<{ credential_id: string; transports: string[] }[]>`
      select credential_id, transports from public.aok_passkeys where profile_id = ${profileId}::uuid`
    return l.map(x => ({ credentialId: x.credential_id, transports: x.transports }))
  },
  async identite(profileId) {
    const l = (await tx.$queryRaw<{ email: string | null }[]>`
      select u.email from auth.users u join public.profiles p on p.id = u.id where u.id = ${profileId}::uuid`)[0]
    return l ? { email: l.email } : null
  },
})

async function consommer(challengeHmac: string, ceremonie: Ceremonie, profileId: string | null): Promise<ChallengeConsomme> {
  // Atomique : un seul UPDATE pose utilise_le. Deux envois du meme challenge : un seul passe.
  const pris = await prisma.$queryRaw<{ id: bigint; profile_id: string | null }[]>`
    update public.aok_passkey_challenges
       set utilise_le = now()
     where challenge_hmac = ${challengeHmac} and app = ${APP} and ceremonie = ${ceremonie} and issue = 'emis'
       and utilise_le is null and expire_le > now()
       and (${profileId}::uuid is null or profile_id = ${profileId}::uuid)
    returning id, profile_id::text as profile_id`
  if (pris[0]) return { etat: 'ok', id: Number(pris[0].id), profileId: pris[0].profile_id }
  const l = (await prisma.$queryRaw<{ utilise: boolean }[]>`
    select (utilise_le is not null) as utilise from public.aok_passkey_challenges
    where challenge_hmac = ${challengeHmac}`)[0]
  if (!l) return { etat: 'inconnu' }
  return { etat: l.utilise ? 'utilise' : 'expire' }
}

async function marquerIssue(challengeId: number, issue: Issue, profileId: string | null, passkeyId: number | null) {
  await prisma.$executeRaw`
    update public.aok_passkey_challenges
       set issue = ${issue}, profile_id = coalesce(${profileId}::uuid, profile_id), passkey_id = ${passkeyId}::bigint
     where id = ${challengeId}::bigint`
}

const transports = (t: string[]) => t as AuthenticatorTransport[]

/** L'identifiant d'utilisateur WebAuthn : le profile_id (il revient en userHandle a la connexion). */
const userIdDe = (profileId: string) => new TextEncoder().encode(profileId.toLowerCase())

// ---------------------------------------------------------------------------
// Les quatre gestes
// ---------------------------------------------------------------------------

/** POST /api/cockpit/passkey/connexion/options (public). */
export async function optionsConnexionCockpit(ip: string | null): Promise<Reponse> {
  const pr = prerequis()
  if (!pr.ok) return pr.reponse
  return optionsConnexion(ip, {
    secret: pr.secret,
    dansVerrou: (ipHmac, f) => prisma.$transaction(async tx => {
      await tx.$queryRaw`select count(*)::int as n from (select pg_advisory_xact_lock(hashtextextended(${`aok_passkey/ip/${ipHmac}`}::text, 0))) as verrou`
      return f(txOptions(tx))
    }),
    async generer() {
      // Pas d'allowCredentials : cles decouvrables, l'appareil propose les comptes qu'il connait.
      const options = await generateAuthenticationOptions({ rpID: pr.config.rpId, userVerification: 'required', timeout: 120_000 })
      return { options: options as unknown as Record<string, unknown>, challenge: options.challenge }
    },
    journal,
    codeErreur,
  })
}

/** POST /api/cockpit/passkey/connexion (public) : rend un token_hash pour verifyOtp. */
export async function connexionCockpit(brut: unknown): Promise<Reponse> {
  const pr = prerequis()
  if (!pr.ok) return pr.reponse
  const client = clientAdmin()
  if (!client) return CONFIG
  return connecter(brut, {
    secret: pr.secret,
    config: pr.config,
    consommer,
    async passkey(credentialId): Promise<PasskeyStockee | null> {
      const l = (await prisma.$queryRaw<{ id: bigint; profile_id: string; credential_id: string; cle_publique: Uint8Array; compteur: bigint; transports: string[] }[]>`
        select id, profile_id::text as profile_id, credential_id, cle_publique, compteur, transports
        from public.aok_passkeys where credential_id = ${credentialId}`)[0]
      if (!l) return null
      return {
        id: Number(l.id), profileId: l.profile_id, credentialId: l.credential_id,
        clePublique: new Uint8Array(l.cle_publique), compteur: Number(l.compteur), transports: l.transports,
      }
    },
    async echecsCompteHeure(profileId) {
      const l = (await prisma.$queryRaw<{ n: number }[]>`
        select count(*)::int as n from public.aok_passkey_challenges
        where profile_id = ${profileId}::uuid and ceremonie = 'connexion'
          and issue in ('signature', 'hors_allowlist', 'compte') and cree_le > now() - interval '1 hour'`)[0]
      return l?.n ?? 0
    },
    async verifier({ reponse, challenge, passkey, config: c }) {
      try {
        const v = await verifyAuthenticationResponse({
          response: reponse as AuthenticationResponseJSON,
          expectedChallenge: challenge,
          expectedOrigin: c.origines,
          expectedRPID: c.rpId,
          requireUserVerification: true,
          credential: {
            id: passkey.credentialId,
            publicKey: new Uint8Array(passkey.clePublique),
            counter: passkey.compteur,
            transports: transports(passkey.transports),
          },
        })
        return v.verified ? { ok: true, compteur: v.authenticationInfo.newCounter } : { ok: false, raison: 'non verifiee' }
      } catch (err) {
        return { ok: false, raison: err instanceof Error ? err.name : 'erreur' }
      }
    },
    async compte(profileId) {
      const l = (await prisma.$queryRaw<{ email: string | null; autorise: boolean }[]>`
        select u.email, (exists (select 1 from public.cockpit_allowlist a where a.user_id = u.id) or exists (select 1 from public.cockpit_niveaux n where n.user_id = u.id and n.niveau = 'animateur')) as autorise
        from auth.users u where u.id = ${profileId}::uuid`)[0]
      return l ? { autorise: l.autorise, emailConnexion: l.email } : null
    },
    async marquerUtilisee(passkeyId, compteur) {
      await prisma.$executeRaw`
        update public.aok_passkeys set compteur = greatest(compteur, ${compteur}::bigint), derniere_utilisation = now()
        where id = ${passkeyId}::bigint`
    },
    issue: marquerIssue,
    genererJeton: email => genererJetonConnexion(client, email),
    journal,
    codeErreur,
  })
}

/** POST /api/cockpit/passkey/enregistrement/options (session Cockpit, garde dans la route). */
export async function optionsEnregistrementCockpit(profileId: string, ip: string | null): Promise<Reponse> {
  const pr = prerequis()
  if (!pr.ok) return pr.reponse
  return optionsEnregistrement(profileId, ip, {
    secret: pr.secret,
    dansVerrou: (id, f) => prisma.$transaction(async tx => {
      await tx.$queryRaw`select count(*)::int as n from (select pg_advisory_xact_lock(hashtextextended(${`aok_passkey/compte/${id}`}::text, 0))) as verrou`
      return f(txOptionsEnregistrement(tx))
    }),
    async generer({ profileId: id, nomUtilisateur, exclure }) {
      const options = await generateRegistrationOptions({
        rpName: RP_NOM,
        rpID: pr.config.rpId,
        userName: nomUtilisateur,
        userDisplayName: nomUtilisateur,
        userID: userIdDe(id),
        attestationType: 'none',
        timeout: 120_000,
        excludeCredentials: exclure.map(e => ({ id: e.credentialId, transports: e.transports })),
        // Cle decouvrable (connexion sans taper d'adresse) et verification de la personne (visage, empreinte, code).
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      })
      return { options: options as unknown as Record<string, unknown>, challenge: options.challenge }
    },
    journal,
    codeErreur,
  })
}

/** POST /api/cockpit/passkey/enregistrement (session Cockpit). */
export async function enregistrementCockpit(
  profileId: string, corps: { reponse?: unknown; nom?: unknown } | null, userAgent: string | null,
): Promise<Reponse> {
  const pr = prerequis()
  if (!pr.ok) return pr.reponse
  return verifierEnregistrement(profileId, corps, userAgent, {
    secret: pr.secret,
    config: pr.config,
    consommer,
    async verifier({ reponse, challenge, config: c }) {
      try {
        const v = await verifyRegistrationResponse({
          response: reponse as RegistrationResponseJSON,
          expectedChallenge: challenge,
          expectedOrigin: c.origines,
          expectedRPID: c.rpId,
          requireUserVerification: true,
        })
        if (!v.verified) return { ok: false, raison: 'non verifiee' }
        const i = v.registrationInfo
        const cle: CleVerifiee = {
          credentialId: i.credential.id,
          clePublique: i.credential.publicKey,
          compteur: i.credential.counter,
          transports: (i.credential.transports ?? []).map(String),
          multiAppareils: i.credentialDeviceType === 'multiDevice',
          sauvegardee: i.credentialBackedUp,
        }
        return { ok: true, cle }
      } catch (err) {
        return { ok: false, raison: err instanceof Error ? err.name : 'erreur' }
      }
    },
    async compterPasskeys(id) {
      const l = (await prisma.$queryRaw<{ n: number }[]>`
        select count(*)::int as n from public.aok_passkeys where profile_id = ${id}::uuid`)[0]
      return l?.n ?? 0
    },
    async inserer(id, cle, nom) {
      const l = await prisma.$queryRaw<{ id: bigint }[]>`
        insert into public.aok_passkeys
          (profile_id, credential_id, cle_publique, compteur, transports, nom, multi_appareils, sauvegardee, app_creation)
        values (
          ${id}::uuid, ${cle.credentialId}, ${Buffer.from(cle.clePublique)}, ${cle.compteur}::bigint, ${cle.transports}::text[],
          ${nom}, ${cle.multiAppareils}, ${cle.sauvegardee}, ${APP})
        on conflict (credential_id) do nothing
        returning id`
      return l[0] ? { ok: true, id: Number(l[0].id) } : { ok: false, doublon: true }
    },
    issue: (challengeId, issue, passkeyId) => marquerIssue(challengeId, issue, null, passkeyId),
    journal,
    codeErreur,
  })
}

// ---------------------------------------------------------------------------
// Les appareils du compte
// ---------------------------------------------------------------------------

/** GET /api/cockpit/passkey/appareils (session Cockpit) : les appareils du compte connecte, rien d'autre. */
export async function listerAppareils(profileId: string): Promise<Reponse> {
  if (passkeyCoupee()) return COUPE
  try {
    const l = await prisma.$queryRaw<{ id: bigint; nom: string; cree_le: Date; derniere_utilisation: Date | null }[]>`
      select id, nom, cree_le, derniere_utilisation from public.aok_passkeys
      where profile_id = ${profileId}::uuid order by cree_le`
    return {
      status: 200,
      corps: {
        ok: true,
        appareils: l.map(a => ({
          id: Number(a.id), nom: a.nom, ajoute_le: a.cree_le.toISOString(),
          utilise_le: a.derniere_utilisation ? a.derniere_utilisation.toISOString() : null,
        })),
      },
    }
  } catch (err) {
    journal(`liste compte=${profileId.slice(0, 8)} : base ${codeErreur(err)}`)
    return { status: 503, corps: { ok: false, erreur: 'indisponible', message: 'La liste des appareils ne répond pas pour le moment.' } }
  }
}

/** DELETE /api/cockpit/passkey/appareils { id } (session Cockpit) : retire un appareil DU COMPTE CONNECTE seulement. */
export async function retirerAppareil(profileId: string, brut: unknown): Promise<Reponse> {
  if (passkeyCoupee()) return COUPE
  const id = lireIdAppareil(brut)
  if (!id) return { status: 400, corps: { ok: false, erreur: 'id', message: 'Appareil illisible.' } }
  try {
    const n = await prisma.$executeRaw`
      delete from public.aok_passkeys where id = ${id}::bigint and profile_id = ${profileId}::uuid`
    if (n === 0) return { status: 404, corps: { ok: false, erreur: 'inconnu', message: "Cet appareil n'est plus sur ce compte." } }
    journal(`retrait compte=${profileId.slice(0, 8)} appareil=${id} : ok`)
    return { status: 200, corps: { ok: true } }
  } catch (err) {
    journal(`retrait compte=${profileId.slice(0, 8)} : base ${codeErreur(err)}`)
    return { status: 503, corps: { ok: false, erreur: 'indisponible', message: "L'appareil n'a pas pu être retiré. Réessayez." } }
  }
}
