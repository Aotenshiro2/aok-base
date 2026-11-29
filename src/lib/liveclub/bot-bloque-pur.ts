// (29/11, Brice) LE BOT DES MEMBRES BLOQUE : la partie pure (aucune base,
// aucun reseau). bot-bloque.ts note l'etat, passage.ts (tache bot_bloque) agit.
//
// - Seul le VRAI blocage compte : Telegram repond 403 « Forbidden: bot was
//   blocked by the user ». Un compte supprime (« user is deactivated »), un bot
//   jamais ouvert (« bot can't initiate conversation with a user »), un 400
//   « chat not found », un 429, une panne ou une erreur sans code ne comptent pas.
// - L'etat : bloque = un blocage note (ou une ancienne trace d'envoi au
//   libelle « blocked by the user ») PLUS RECENT que son dernier message entrant
//   au bot (cockpit_liveclub_conversations.maj_le), et pas efface par une sonde
//   qui est passee.
// - La decision du passage : acces broker gratuit (sans abonnement payant ni
//   exemption) = sortie SANS ban ; abonne ou acces manuel = alerte seulement ;
//   exemption, admin, createur = proteges, rien a dire.

/** Ce que dit une reponse de Telegram, pour la regle du bot bloque. */
export type ClasseReponseTelegram =
  | 'ok' | 'bloque' | 'desactive' | 'jamais_ouvert' | 'refus_autre' | 'introuvable' | 'limite' | 'panne' | 'autre'

/** Une reponse telle que la rend appelTelegram (telegram.ts) : ok, ou erreur (« Telegram <methode> : <description> ») et code. */
export type ReponseTelegramLue = { ok: boolean; code?: number | null; erreur?: string | null }

export function classerReponseTelegram(r: ReponseTelegramLue): ClasseReponseTelegram {
  if (r.ok) return 'ok'
  const texte = String(r.erreur ?? '')
  const code = typeof r.code === 'number' ? r.code : null
  if (code === null) return 'panne'
  if (code === 403) {
    if (/bot was blocked by the user/i.test(texte)) return 'bloque'
    if (/user is deactivated/i.test(texte)) return 'desactive'
    if (/can.t initiate conversation/i.test(texte)) return 'jamais_ouvert'
    return 'refus_autre'
  }
  if (code === 400 && /chat not found/i.test(texte)) return 'introuvable'
  if (code === 429) return 'limite'
  if (code >= 500) return 'panne'
  return 'autre'
}

/** Le SEUL cas qui compte. */
export function estVraiBlocage(r: ReponseTelegramLue): boolean {
  return classerReponseTelegram(r) === 'bloque'
}

/** Les methodes d'ENVOI prive du bot des membres qui notent un blocage. */
export const METHODES_ENVOI_PRIVE: ReadonlySet<string> = new Set([
  'sendMessage', 'sendPhoto', 'sendDocument', 'sendVideo', 'sendAudio', 'sendVoice', 'sendAnimation',
  'sendMediaGroup', 'copyMessage', 'forwardMessage', 'sendChatAction',
])

/** Un chat prive : un identifiant d'utilisateur, entier positif (un groupe est negatif). */
export function chatPrive(chat: unknown): number | null {
  const n = typeof chat === 'number' ? chat : typeof chat === 'string' && /^\d+$/.test(chat) ? Number(chat) : NaN
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/** Faut-il noter un blocage pour cet appel ? Le numero du compte, ou null. */
export function blocageANoter(methode: string, corps: Record<string, unknown>, r: ReponseTelegramLue): number | null {
  if (!METHODES_ENVOI_PRIVE.has(methode)) return null
  if (!estVraiBlocage(r)) return null
  return chatPrive(corps.chat_id)
}

/**
 * Une ancienne trace d'envoi (campagne bf_anciens_2026 et autres) : details.telegram.code
 * et details.telegram.libelle. Ne compte que le libelle « blocked by the user ».
 */
export function traceDeBlocage(details: unknown): boolean {
  const t = (details as { telegram?: { code?: unknown; libelle?: unknown } } | null)?.telegram
  if (!t) return false
  if (String(t.code ?? '') !== '403') return false
  return /blocked by the user/i.test(String(t.libelle ?? ''))
}

/**
 * L'etat d'un compte : les blocages encore valables (notes ou traces, non
 * effaces) et son dernier message entrant. Bloque si au moins un blocage est
 * plus recent que ce message ; `depuis` = le plus ancien de ces blocages (il
 * identifie l'episode : stable tant qu'il n'ecrit pas au bot et qu'aucune
 * sonde ne passe).
 */
export function etatBotBloque(p: { blocages: (Date | string)[]; dernierEntrant: Date | string | null }): { bloque: boolean; depuis: string | null } {
  const entrant = p.dernierEntrant === null ? null : new Date(p.dernierEntrant).getTime()
  const valables = p.blocages
    .map(b => new Date(b).getTime())
    .filter(t => Number.isFinite(t) && (entrant === null || !Number.isFinite(entrant) || t > entrant))
    .sort((a, b) => a - b)
  if (!valables.length) return { bloque: false, depuis: null }
  return { bloque: true, depuis: new Date(valables[0]).toISOString() }
}

/** Le type d'acces que l'alerte nomme. */
export type AccesBotBloque = 'acces_broker' | 'abonnement' | 'acces_manuel'

export type DecisionBotBloque =
  | { action: 'sortir'; acces: 'acces_broker' }
  | { action: 'alerter'; acces: 'abonnement' | 'acces_manuel' }
  | { action: 'proteger' }
  | { action: 'absent' }
  | { action: 'sans_droit' }
  | { action: 'inconnu' }

/**
 * La decision pour un compte au bot bloque, present ou non. `abonnementParEmail`
 * : un abonnement Live Club qui ouvre le groupe, trouve par l'email de son acces
 * broker (null = illisible). Le droit est celui de droitLiveClub : exemption,
 * puis abonnement, puis acces broker, puis acces manuel (le premier 'oui' tranche).
 */
export function decisionBotBloque(p: {
  presence: 'oui' | 'non' | 'inconnu'
  intouchable: boolean
  droit: 'oui' | 'non' | 'inconnu'
  raison: 'exemption' | 'abonnement' | 'acces_broker' | 'acces_manuel' | null
  abonnementParEmail?: boolean | null
}): DecisionBotBloque {
  if (p.presence === 'inconnu') return { action: 'inconnu' }
  if (p.presence === 'non') return { action: 'absent' }
  if (p.intouchable) return { action: 'proteger' }
  if (p.droit === 'inconnu') return { action: 'inconnu' }
  if (p.droit === 'non') return { action: 'sans_droit' }
  if (p.raison === 'exemption') return { action: 'proteger' }
  if (p.raison === 'abonnement') return { action: 'alerter', acces: 'abonnement' }
  if (p.raison === 'acces_manuel') return { action: 'alerter', acces: 'acces_manuel' }
  if (p.raison === 'acces_broker') {
    if (p.abonnementParEmail === undefined || p.abonnementParEmail === null) return { action: 'inconnu' }
    return p.abonnementParEmail ? { action: 'alerter', acces: 'abonnement' } : { action: 'sortir', acces: 'acces_broker' }
  }
  return { action: 'inconnu' }
}

/** Ce que l'alerte dit avoir fait. */
export type IssueBotBloque = 'sorti' | 'simule' | 'abonne' | 'acces_manuel'

export const MARQUEUR_ALERTE_BOT_BLOQUE = "[système] Alerte « bot des membres bloqué », envoyée automatiquement par le passage du matin (ce n'est pas une question de l'équipe)."

const LIBELLES_ACCES: Record<AccesBotBloque, string> = {
  acces_broker: 'accès gratuit par le broker',
  abonnement: 'abonné au Live Club',
  acces_manuel: 'accès posé à la main par l\'équipe',
}

/** L'alerte a Brice et Melanie : qui, le type d'acces, ce qui a ete fait, comment il revient. Trois lignes. */
export function texteAlerteBotBloque(p: { qui: string | null; telegramId: number; acces: AccesBotBloque; issue: IssueBotBloque }): string {
  const qui = p.qui?.trim() ? `${p.qui.trim()} (u${p.telegramId})` : `u${p.telegramId}`
  const l1 = `Bot des membres bloqué : ${qui}, ${LIBELLES_ACCES[p.acces]}.`
  let l2: string
  let l3: string
  if (p.issue === 'sorti') {
    l2 = "Il est sorti du groupe, sans blocage. Aucun message ne lui est parti : il a bloqué le bot."
    l3 = "Pour revenir : il débloque le bot et rouvre /menu pour recevoir son lien. Son accès broker est encore valide, son droit le laisse rentrer."
  } else if (p.issue === 'simule') {
    l2 = "Sortie simulée : il reste dans le groupe tant que la sortie automatique n'est pas activée."
    l3 = "Pour éviter la sortie : il débloque le bot et rouvre /menu. Son accès broker est encore valide."
  } else {
    l2 = p.issue === 'abonne'
      ? "Il paie son abonnement : il reste dans le groupe, rien n'a été fait."
      : "Son accès est posé à la main : il reste dans le groupe, rien n'a été fait."
    l3 = "Il ne reçoit plus les messages du bot (rappels, factures). Pour les recevoir : il débloque le bot et rouvre /menu."
  }
  return [l1, l2, l3].join('\n')
}
