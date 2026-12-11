// Fonctions pures de scripts/noel-live-club-formation.mjs (Live Club inclus avec
// la formation « Trader autonome », offre Noel 2026, go de Brice du 11/12) :
// la fenetre d'achat, le masquage des emails, le tri des achats. Aucune base,
// aucun reseau : verifiees par scripts/verifier-noel-live-club-formation.mjs.

/** L'offre achetee : formation-complete (l'offre regroupee formation-complete-coaching pose aussi son acces sur elle). */
export const OFFRE_FORMATION = 'formation-complete'

/**
 * Du 20/12/2026 00:00 au 24/12/2026 23:59:59, heure de Paris (UTC+1 en
 * decembre), sur academie_acces.debut. Fin EXCLUE : 25/12 00:00 Paris.
 */
export const FENETRE_NOEL = Object.freeze({
  debut: new Date('2026-12-20T00:00:00+01:00'),
  finExclue: new Date('2026-12-25T00:00:00+01:00'),
})

export const ACTEUR_NOEL = 'agent:academie-noel'
export const NOTE_NOEL = 'Noël 2026 : Live Club inclus avec Trader autonome'

// Les achats de la fenetre ($1 offre, $2 debut, $3 fin exclue ; retires compris, pour les compter), avec l'email du
// compte quand la ligne n'en porte pas, et le drapeau « deja un acces formation ».
export const SQL_ACHATS = `
select a.source, a.debut, a.note, a.retire_le,
       lower(trim(coalesce(nullif(trim(a.email), ''), u.email))) as email,
       exists (
         select 1 from public.cockpit_liveclub_acces c
          where lower(c.email) = lower(trim(coalesce(nullif(trim(a.email), ''), u.email)))
            and c.motif = 'formation'
       ) as deja_formation
  from public.academie_acces a
  join public.academie_offres o on o.id = a.offre_id
  left join auth.users u on u.id = a.user_id
 where o.slug = $1::text
   and a.source in ('paypal', 'stripe')
   and a.debut >= $2::timestamptz
   and a.debut <  $3::timestamptz
 order by a.debut
`

/** true si la date (Date ou texte ISO) tombe dans la fenetre de Noel. */
export function dansLaFenetre(quand) {
  const t = new Date(quand).getTime()
  if (Number.isNaN(t)) return false
  return t >= FENETRE_NOEL.debut.getTime() && t < FENETRE_NOEL.finExclue.getTime()
}

/** a***@domaine : jamais l'email en clair dans une sortie. Vide ou sans @ : « (sans email) » / « *** ». */
export function masquerEmail(email) {
  const e = String(email ?? '').trim().toLowerCase()
  if (!e) return '(sans email)'
  const at = e.lastIndexOf('@')
  if (at < 1) return '***'
  return `${e[0]}***${e.slice(at)}`
}

/** Un achat d'essai : sa note parle d'essai ou de test (« ACHAT TEST (essai a 1 EUR...) »). */
export function estAchatEssai(note) {
  return /\b(essai|test)\b/i.test(String(note ?? ''))
}

/**
 * Les achats lus en base -> ceux a traiter, un par email (le plus ancien),
 * plus les ecartes avec leur raison. Une ligne : { email, debut, note,
 * retire_le, deja_formation }. L'ordre d'entree (par debut) est garde.
 */
export function trierAchats(achats, { avecEssais = false } = {}) {
  const retenus = []
  const ecartes = []
  const vus = new Set()
  for (const a of achats) {
    const email = String(a.email ?? '').trim().toLowerCase()
    let raison = null
    if (!email) raison = 'sans email'
    else if (a.retire_le) raison = 'acces retire'
    else if (!dansLaFenetre(a.debut)) raison = 'hors fenetre'
    else if (!avecEssais && estAchatEssai(a.note)) raison = 'essai'
    else if (a.deja_formation) raison = 'deja un acces formation'
    else if (vus.has(email)) raison = 'doublon (meme email)'
    if (raison) {
      ecartes.push({ ...a, email, raison })
      continue
    }
    vus.add(email)
    retenus.push({ ...a, email })
  }
  return { retenus, ecartes }
}

/** Un resultat d'accorderAccesBroker -> une ligne lisible, email masque. */
export function libelleResultat(r) {
  const qui = masquerEmail(r.email)
  switch (r.resultat) {
    case 'accorde': {
      const bouts = [r.renvoi ? 'deja accorde, invitation RENVOYEE' : r.enchaine ? 'accorde (enchaine apres le broker, sans invitation)' : 'accorde']
      if (!r.enchaine) bouts.push(r.emailEnvoye ? 'mail parti' : 'MAIL PAS PARTI')
      if (r.jusquau) bouts.push(`jusqu'au ${r.jusquau}`)
      if (r.erreur) bouts.push(r.erreur)
      return `${qui} : ${bouts.join(', ')}`
    }
    case 'deja_abonne': return `${qui} : deja abonne au Live Club, rien accorde, aucun mail`
    case 'deja_accorde': return `${qui} : deja accorde${r.jusquau ? ` (jusqu'au ${r.jusquau})` : ''}, aucun mail`
    case 'invalide': return `${qui} : email invalide, refuse`
    default: return `${qui} : ECHEC, rien accorde${r.erreur ? ` (${r.erreur})` : ''}`
  }
}
