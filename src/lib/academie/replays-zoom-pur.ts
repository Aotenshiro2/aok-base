// LES REPLAYS ZOOM DU LIVE CLUB : LA DEMANDE DE VALIDATION (28/11/2026, brief
// D:\7_Agents\briefs\2026-11-28-replays-zoom-circuit-validation.md, go de Brice « Oui, lance »).
//
// Brice : « etre sur que les videos qui partent ne soient pas des coachings
// individuels ou des choses qui n'ont pas de rapport avec le live club [...]
// nous envoyer une demande via agent AOK pour finaliser le post, du moins
// valider ». Pour la source Zoom seulement, cela remplace « replays publies par
// defaut » (15/11).
//
// Le circuit (passage de Windows, D:\6_Societe\Pilotage\Academie\catalogue\outils\replays_zoom.py) :
//   attendu (le live de Mel ou d'Adrien est au calendrier) -> trouve (un
//   enregistrement Zoom commence pres du debut prevu) -> en_attente_validation
//   (la demande est partie a Brice, Mel et Adrien) -> valide | refuse (un refus
//   est definitif) -> publie (la meme suite que replays_automatiques.py).
// Rien ne part sur Bunny ni dans le module avant « valide ». Sans reponse, rien
// ne part ; une seule relance le lendemain, puis plus rien.
//
// 30/11 (soir), Brice : « sur l'Academie, ca se publie direct. Et c'est plus
// pour le Telegram, section replay, que l'on va valider. » La lecon passe en
// ligne des que le replay est pret, sans clic ; la demande ne porte plus que sur
// le post de la video dans le sujet Replay (topic 12). Ne pas publier = pas de
// post, la lecon reste en ligne. Les statuts ne changent pas : 'publie' veut
// dire maintenant « video postee dans le sujet Replay ».
//
// Ce fichier est PUR : aucun import a l'execution (scripts/verifier-replays-zoom.mjs
// le teste sans base ni reseau ; scripts/replays-zoom.mjs l'importe tel quel).
// Les textes partent en texte brut (pas de parse_mode), sans tiret cadratin.

export type StatutDemande = 'en_attente_validation' | 'valide' | 'refuse' | 'publie'
export const STATUTS_DEMANDE: readonly StatutDemande[] = ['en_attente_validation', 'valide', 'refuse', 'publie']

export type Nature = 'live_club' | 'coaching' | 'reunion' | 'autre'
export const NATURES: readonly Nature[] = ['live_club', 'coaching', 'reunion', 'autre']

/** Seuils du signal rouge (Brice, 28/11). */
export const DUREE_ROUGE_MIN = 20
export const PARTICIPANTS_ROUGE = 3

/** Un destinataire de la demande : son prenom, son compte Telegram, le message recu (pour retirer les boutons). */
export type Destinataire = { qui: string; telegram_id: number; message_id?: number | null }

/** Ce que la demande montre. `debut` en ISO (UTC), affiche a l'heure de Paris. */
export type InfosDemande = {
  titre: string
  animateur: string
  debut: string
  duree_s: number | null
  participants: number | null
  nature: Nature | null
  nature_raison: string | null
  /** (30/11) aucun live de Mel ou d'Adrien au calendrier a cette heure. */
  hors_calendrier?: boolean
  /** (30/11) deja en ligne dans une lecon Masterclass (meme video Bunny) : son titre. */
  masterclass?: string | null
  /** (30/11 soir) la lecon, deja en ligne a l'Academie : https://aoknowledge.com/academie/<module>/<lecon>. */
  lien?: string | null
  /** (30/11 soir) les constats du controle automatique, deja mis en forme : « mise en cause à 1:19:55, nom complet à 1:11:10 ». */
  controle?: string | null
  /** (04/12) live Google Meet de Brice (replays_meet.py) : pas de nombre de participants, la ligne le dit. */
  meet?: boolean
  /** (04/12) la lecon est restee en BROUILLON (controle automatique) : elle n'est pas en ligne et y reste. */
  brouillon?: boolean
}

/** Un lien de lecon de l'Academie, sinon null (rien d'autre ne part dans la demande). */
export function lienAcademie(v: unknown): string | null {
  const t = typeof v === 'string' ? v.trim() : ''
  return /^https:\/\/aoknowledge\.com\/academie\/[a-z0-9][a-z0-9-]{0,80}\/[a-z0-9][a-z0-9-]{0,120}$/.test(t) ? t : null
}

// ---------------------------------------------------------------- signal rouge
/** Les raisons du signal rouge, dans l'ordre de la demande. Vide = pas de signal. */
export function signauxRouges(i: Pick<InfosDemande, 'duree_s' | 'participants' | 'nature'>): string[] {
  const s: string[] = []
  if (typeof i.duree_s === 'number' && i.duree_s < DUREE_ROUGE_MIN * 60) s.push(`moins de ${DUREE_ROUGE_MIN} min`)
  if (typeof i.participants === 'number' && i.participants < PARTICIPANTS_ROUGE) s.push(`moins de ${PARTICIPANTS_ROUGE} participants`)
  if (i.nature && i.nature !== 'live_club') s.push(`la transcription ressemble à ${LIBELLE_NATURE_COURT[i.nature]}`)
  return s
}

const LIBELLE_NATURE: Record<Nature, string> = {
  live_club: 'live de groupe du Live Club',
  coaching: 'coaching individuel',
  reunion: 'réunion',
  autre: 'autre chose qu\'un live',
}
const LIBELLE_NATURE_COURT: Record<Nature, string> = {
  live_club: 'un live',
  coaching: 'un coaching',
  reunion: 'une réunion',
  autre: 'autre chose qu\'un live',
}

// ---------------------------------------------------------------- mise en forme
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

/** Jour, date et heure de Paris : « lundi 17/11 à 09:00 ». */
export function quandParis(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '?'
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris', weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d).map(x => [x.type, x.value]))
  const jour = String(p.weekday ?? JOURS[d.getUTCDay()]).toLowerCase()
  return `${jour} ${p.day}/${p.month} à ${p.hour}:${p.minute}`
}

/** « 17/11 » a Paris. */
export function dateParis(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '?'
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit' }).format(d)
}

export function dureeTexte(s: number | null | undefined): string {
  if (typeof s !== 'number' || !Number.isFinite(s) || s <= 0) return 'durée inconnue'
  const m = Math.round(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${Math.max(1, m)} min`
}

function propre(t: unknown, max: number): string {
  const s = typeof t === 'string' ? t : ''
  return s.replace(/[\u2014\u2013]/g, '-').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

// ---------------------------------------------------------------- les textes
/** La demande : courte, une idee par ligne, le signal rouge en tete s'il y en a un. Elle ne porte que sur le post. */
export function texteDemande(i: InfosDemande): string {
  const rouges = signauxRouges(i)
  const lignes: string[] = []
  if (rouges.length > 0) lignes.push(`🔴 SIGNAL ROUGE : ${rouges.join(', ')}.`)
  lignes.push(`Replay à poster dans le sujet Replay : ${propre(i.titre, 160) || 'Live Club'}`)
  const qui = typeof i.participants === 'number' ? `${i.participants} participant${i.participants > 1 ? 's' : ''}` : i.meet ? 'live Google Meet' : 'participants inconnus'
  lignes.push(`${propre(i.animateur, 60) || '?'}, ${quandParis(i.debut)}, ${dureeTexte(i.duree_s)}, ${qui}.`)
  if (i.hors_calendrier) lignes.push('Pas au calendrier.')
  if (i.masterclass) lignes.push(`Déjà en ligne dans Masterclass (${propre(i.masterclass, 100)}) : à poster aussi dans le sujet Replay ?`)
  if (i.nature) {
    const raison = propre(i.nature_raison, 220)
    lignes.push(`Nature estimée : ${LIBELLE_NATURE[i.nature]}.${raison ? ` ${raison}` : ''}`)
  }
  const controle = propre(i.controle, 160).replace(/\.+$/, '')
  if (controle) lignes.push(`Contrôle : ${controle}.`)
  const lien = lienAcademie(i.lien)
  if (i.brouillon) lignes.push("La leçon est en brouillon à l'Académie (contrôle automatique) : elle n'est pas en ligne et y reste, quel que soit le choix.")
  else lignes.push(lien ? `La leçon est déjà en ligne à l'Académie : ${lien}` : "La leçon est déjà en ligne à l'Académie.")
  lignes.push('Publier : la vidéo part dans le sujet Replay du Live Club.')
  lignes.push(i.brouillon ? 'Ne pas publier : pas de post.' : 'Ne pas publier : pas de post, la leçon reste en ligne.')
  lignes.push('Sans réponse, rien ne part dans le sujet Replay. Le premier qui répond tranche.')
  return lignes.join('\n')
}

/** La relance du lendemain, une seule fois. */
export function texteRelance(i: InfosDemande): string {
  const rouges = signauxRouges(i)
  return [
    `Relance : le post du replay du ${quandParis(i.debut)} (${propre(i.titre, 80) || 'Live Club'}, ${propre(i.animateur, 60) || '?'}) dans le sujet Replay attend toujours une réponse.`,
    ...(rouges.length > 0 ? [`🔴 SIGNAL ROUGE : ${rouges.join(', ')}.`] : []),
    i.brouillon
      ? 'Sans réponse, la vidéo ne part pas dans le sujet Replay (la leçon reste en brouillon à l\'Académie). Pas d\'autre relance.'
      : 'Sans réponse, la vidéo ne part pas dans le sujet Replay (la leçon reste en ligne à l\'Académie). Pas d\'autre relance.',
  ].join('\n')
}

export type Verbe = 'publier' | 'ne_pas_publier'

/** Aux autres destinataires, une fois tranche. */
export function texteDejaDecide(i: Pick<InfosDemande, 'titre' | 'debut'>, statut: StatutDemande, par: string | null): string {
  const qui = propre(par, 40) || "Quelqu'un de l'équipe"
  const quoi = `le replay du ${dateParis(i.debut)} (${propre(i.titre, 80) || 'Live Club'})`
  if (statut === 'refuse') return `Déjà refusé par ${qui} : ${quoi} ne part pas dans le sujet Replay. La leçon reste en ligne à l'Académie.`
  return `Déjà validé par ${qui} : ${quoi} part dans le sujet Replay. Rien d'autre à faire.`
}

/** A celui qui vient de trancher. */
export function texteConfirmation(i: Pick<InfosDemande, 'titre' | 'debut'>, verbe: Verbe): string {
  const quoi = `le replay du ${dateParis(i.debut)} (${propre(i.titre, 80) || 'Live Club'})`
  return verbe === 'publier'
    ? `C'est noté : ${quoi} part dans le sujet Replay dans la demi-heure.`
    : `C'est noté : ${quoi} ne part pas dans le sujet Replay. Le refus est définitif, la leçon reste en ligne à l'Académie.`
}

// ---------------------------------------------------------------- les boutons
// callback_data : rz:p:<id> (Publier) et rz:n:<id> (Ne pas publier), id = academie_replays_zoom.id.
export const LIBELLE_PUBLIER = 'Publier'
export const LIBELLE_NE_PAS_PUBLIER = 'Ne pas publier'

export function dataBouton(id: number, verbe: Verbe): string {
  return `rz:${verbe === 'publier' ? 'p' : 'n'}:${id}`
}

export function clavierDemande(id: number): { text: string; callback_data: string }[][] {
  return [[
    { text: LIBELLE_PUBLIER, callback_data: dataBouton(id, 'publier') },
    { text: LIBELLE_NE_PAS_PUBLIER, callback_data: dataBouton(id, 'ne_pas_publier') },
  ]]
}

export function lireBoutonReplayZoom(data: unknown): { id: number; verbe: Verbe } | null {
  const m = typeof data === 'string' ? /^rz:([pn]):(\d{1,15})$/.exec(data) : null
  if (!m) return null
  const id = Number(m[2])
  return Number.isSafeInteger(id) && id > 0 ? { id, verbe: m[1] === 'p' ? 'publier' : 'ne_pas_publier' } : null
}

// ---------------------------------------------------------------- relectures
/** Les destinataires gardes en base, relus champ par champ (un tableau abime ne donne personne). */
export function lireDestinataires(v: unknown): Destinataire[] {
  if (!Array.isArray(v)) return []
  const out: Destinataire[] = []
  for (const x of v) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    const id = Number(o.telegram_id)
    const qui = typeof o.qui === 'string' ? o.qui.trim().slice(0, 40) : ''
    if (!Number.isSafeInteger(id) || id <= 0 || !qui) continue
    const mid = Number(o.message_id)
    out.push({ qui, telegram_id: id, message_id: Number.isSafeInteger(mid) && mid > 0 ? mid : null })
  }
  return out
}

/** Le clic vient-il d'un destinataire de CETTE demande ? Seule porte d'entree du bouton (Adrien n'a pas de compte du cockpit). */
export function destinataireDuClic(dest: readonly Destinataire[], telegramId: number): Destinataire | null {
  return Number.isSafeInteger(telegramId) && telegramId > 0 ? dest.find(d => d.telegram_id === telegramId) ?? null : null
}

// ---------------------------------------------------------------- calendrier et rapprochement
/** La fenetre de surveillance (Brice : « debut du live plus 1 heure et [...] une surveillance de 2 heures »). */
export const FENETRE_APRES_MIN = 60
export const FENETRE_DUREE_MIN = 120
/**
 * Ecart tolere entre le debut prevu et le debut de la reunion Zoom (start_time). Mesure du 28/11 sur les 10 lives
 * rapproches du 11 au 27/11 : de -9,4 a +14,5 min. 30 min laisse une marge du double sans toucher le live suivant.
 */
export const TOLERANCE_MIN = 30

export type LiveCalendrier = { cle: string; debut: string; animateur: string; titre: string; source: 'programme' | 'ajout' }
export type EnregistrementZoom = { uuid: string; debut: string; duree_min: number | null }

/** Mel ou Adrien ? Le calendrier ecrit « Mel », « Adrien et Mel », « Mélanie ». Brice seul : hors circuit (YouTube). */
export function animateurDuCircuit(animateur: unknown): string | null {
  const t = typeof animateur === 'string' ? animateur.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() : ''
  const mel = /\b(mel|melanie|melmom)\b/.test(t)
  const adrien = /\b(adri|adrien|yesindeed)\b/.test(t)
  if (mel && adrien) return 'Mélanie et Adrien'
  if (mel) return 'Mélanie'
  if (adrien) return 'Adrien'
  return null
}

/** (04/12) Un live de Brice (calendrier : « Brice », « Aotenshiro ») : le circuit des lives Google Meet (replays_meet.py). */
export function animateurBrice(animateur: unknown): string | null {
  const t = typeof animateur === 'string' ? animateur.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() : ''
  return /\b(brice|aotenshiro)\b/.test(t) ? 'Brice' : null
}

export function fenetreSurveillance(debut: string): { du: number; au: number } {
  const t = new Date(debut).getTime()
  return { du: t + FENETRE_APRES_MIN * 60_000, au: t + (FENETRE_APRES_MIN + FENETRE_DUREE_MIN) * 60_000 }
}

/**
 * Chaque live recoit au plus un enregistrement, le plus proche de son debut
 * (dans la tolerance), et un enregistrement ne sert qu'a un live. Les
 * enregistrements sans live sont rendus a part : hors calendrier, jamais publies.
 */
export function rapprocher(
  lives: readonly LiveCalendrier[], enr: readonly EnregistrementZoom[], toleranceMin = TOLERANCE_MIN,
): { paires: { live: LiveCalendrier; enr: EnregistrementZoom; ecart_min: number }[]; sansLive: EnregistrementZoom[]; sansEnr: LiveCalendrier[] } {
  const couples: { li: number; ei: number; ecart: number }[] = []
  lives.forEach((l, li) => enr.forEach((e, ei) => {
    const ecart = (new Date(e.debut).getTime() - new Date(l.debut).getTime()) / 60_000
    if (Number.isFinite(ecart) && Math.abs(ecart) <= toleranceMin) couples.push({ li, ei, ecart })
  }))
  couples.sort((a, b) => Math.abs(a.ecart) - Math.abs(b.ecart))
  const pris = new Set<number>(), servis = new Set<number>()
  const paires: { live: LiveCalendrier; enr: EnregistrementZoom; ecart_min: number }[] = []
  for (const c of couples) {
    if (pris.has(c.ei) || servis.has(c.li)) continue
    pris.add(c.ei); servis.add(c.li)
    paires.push({ live: lives[c.li], enr: enr[c.ei], ecart_min: Math.round(c.ecart * 10) / 10 })
  }
  return {
    paires,
    sansLive: enr.filter((_, i) => !pris.has(i)),
    sansEnr: lives.filter((_, i) => !servis.has(i)),
  }
}
