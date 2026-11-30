// BOT DES MEMBRES BLOQUE : combien seraient touches au prochain passage ?
// LECTURE SEULE. La base est lue dans une transaction `read only` ; Telegram
// n'est lu que par getChatMember (la presence, comme le passage) ; Stripe par
// des lectures (droitLiveClub, abonnements par email). AUCUNE sonde, aucun
// envoi, aucune ecriture. Aucun nom affiche : des nombres par type d'acces.
// node --env-file=.env.local scripts/compter-bot-bloque.mjs
import './resoudre-ts.mjs'

const { prisma } = await import('../src/lib/db.ts')
const { SQL_BLOCAGE_VALABLE } = await import('../src/lib/liveclub/bot-bloque.ts')
const { decisionBotBloque } = await import('../src/lib/liveclub/bot-bloque-pur.ts')
const { droitLiveClub } = await import('../src/lib/liveclub/droits.ts')
const { abonnementsLiveClubParEmail } = await import('../src/lib/liveclub/stripe.ts')
const { abonnementOuvreLeGroupe } = await import('../src/lib/liveclub/pur.ts')
const { lirePresence, estIntouchable } = await import('../src/lib/liveclub/passage-regles.ts')
const { appelTelegram } = await import('../src/lib/liveclub/telegram.ts')
const { chatId } = await import('../src/lib/liveclub/config.ts')

const lire = (requete, ...params) => prisma.$transaction(async (tx) => {
  await tx.$executeRawUnsafe('set transaction read only')
  return tx.$queryRawUnsafe(requete, ...params)
})

async function presence(tid) {
  const c = chatId()
  if (!c) return { etat: 'inconnu', statut: null }
  const r = await appelTelegram('getChatMember', { chat_id: c, user_id: tid })
  if (!r.ok) {
    if (r.code === 400 && /user not found|participant_id_invalid|member not found/i.test(r.erreur)) return { etat: 'non', statut: null }
    return { etat: 'inconnu', statut: null }
  }
  return lirePresence(r.result?.status ?? null, r.result?.is_member)
}

try {
  // Le contexte : toutes les traces valables, presents ou non au registre.
  const [tout] = await lire(`
    select count(*)::int as lignes, count(distinct g.telegram_id)::int as personnes,
      count(*) filter (where g.geste = 'rappel' and g.regle = 'bot_bloque')::int as notes
    from public.cockpit_liveclub_gestes g where ${SQL_BLOCAGE_VALABLE}`)
  console.log(`traces de blocage valables : ${tout.lignes} lignes, ${tout.personnes} personnes (dont ${tout.notes} notes de la regle)`)

  // Les candidats : la meme requete que candidatsBotBloque (sans limite).
  const candidats = await lire(`
    select g.telegram_id
    from public.cockpit_liveclub_gestes g
    join public.cockpit_telegram_membres m on m.telegram_id = g.telegram_id and m.present
    left join public.cockpit_liveclub_conversations c on c.telegram_id = g.telegram_id
    where ${SQL_BLOCAGE_VALABLE}
      and (c.maj_le is null or g.fait_le > c.maj_le)
    group by g.telegram_id`)
  console.log(`candidats (presents au registre, bloque apres leur dernier message) : ${candidats.length}`)

  const n = {
    'acces broker gratuit : SORTI (simule tant que LIVECLUB_BOT_BLOQUE_SORTIES est coupe)': 0,
    'abonne : alerte seule': 0,
    'acces pose a la main : alerte seule': 0,
    'exemption : protege': 0,
    'admin ou createur : protege': 0,
    'sans droit (deja pris par une autre regle)': 0,
    'absent du groupe (Telegram)': 0,
    'inconnu (lecture en echec)': 0,
  }
  for (const c of candidats) {
    const tid = Number(c.telegram_id)
    const p = await presence(tid)
    const intouchable = p.etat === 'oui' && estIntouchable(p)
    let droit = { statut: 'inconnu', raison: null }
    let abonnementParEmail = null
    if (p.etat === 'oui' && !intouchable) {
      try {
        droit = await droitLiveClub(tid)
        if (droit.statut === 'oui' && droit.raison === 'acces_broker' && droit.accesId) {
          const [l] = await lire('select email from public.cockpit_liveclub_acces where acces_id::text = $1', droit.accesId)
          const email = l?.email ?? null
          abonnementParEmail = email ? (await abonnementsLiveClubParEmail(email)).some(abonnementOuvreLeGroupe) : false
        }
      } catch { droit = { statut: 'inconnu', raison: null } }
    }
    const d = decisionBotBloque({ presence: p.etat, intouchable, droit: droit.statut, raison: droit.raison, abonnementParEmail })
    if (d.action === 'sortir') n['acces broker gratuit : SORTI (simule tant que LIVECLUB_BOT_BLOQUE_SORTIES est coupe)']++
    else if (d.action === 'alerter' && d.acces === 'abonnement') n['abonne : alerte seule']++
    else if (d.action === 'alerter') n['acces pose a la main : alerte seule']++
    else if (d.action === 'proteger' && intouchable) n['admin ou createur : protege']++
    else if (d.action === 'proteger') n['exemption : protege']++
    else if (d.action === 'sans_droit') n['sans droit (deja pris par une autre regle)']++
    else if (d.action === 'absent') n['absent du groupe (Telegram)']++
    else n['inconnu (lecture en echec)']++
  }
  for (const [k, v] of Object.entries(n)) console.log(`  ${String(v).padStart(4)}  ${k}`)
} finally {
  await prisma.$disconnect()
}
