/**
 * Rattrapage du 04/12 (relais-reponse.ts) : le relais d'accueil dont l'identifiant Telegram finit par 1350 a
 * repondu en texte, vers 11 h 12 (Paris), au sujet du membre de sa relance « silence » (episode 43). Son fil
 * Support attendait un humain : il n'a recu que la phrase d'attente, rien n'a ete note, la relance est restee
 * ouverte. Ce script prend ce message dans son fil, l'enregistre en note sur le membre de l'episode 43
 * (cockpit_membre_notes, rubrique relais) et ferme l'episode (meme code que le bot : enregistrerInfoRelais).
 *
 * A BLANC par defaut : il lit et affiche ce qu'il ecrirait (noms masques). `--oui` pour ecrire.
 * N'envoie AUCUN message, ne previent personne, ne touche ni a l'abonnement ni a l'acces du membre.
 * Idempotent : la note est deterministe (date du message), la fermeture ne se pose qu'une fois.
 *
 * Lancement (apps/journal-d-etude, DATABASE_URL dans .env) :
 *   node --env-file=.env scripts/relais-rattrapage-0412.mjs [--oui] [--montrer]
 * `--montrer` affiche les textes en clair (a ne pas copier dans un rapport).
 */
import { register } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = pathToFileURL(path.join(RACINE, 'src') + path.sep).href
register('data:text/javascript,' + encodeURIComponent(`
const SRC = ${JSON.stringify(SRC)};
export async function resolve(spec, ctx, next) {
  try { return await next(spec, ctx) } catch (err) {
    let base = null
    if (spec.startsWith('@/')) base = new URL(spec.slice(2), SRC).href
    else if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL) base = new URL(spec, ctx.parentURL).href
    if (!base) throw err
    for (const c of [base + '.ts', base + '/index.ts']) { try { return await next(c, ctx) } catch {} }
    throw err
  }
}`))

const OUI = process.argv.includes('--oui')
const MONTRER = process.argv.includes('--montrer')
const FIN_RELAIS = '1350'
const EPISODE = 43
// 04/12/2026 vers 11 h 12, heure de Paris (10 h 12 UTC) : fenetre de 11 h 00 a 11 h 30.
const DEBUT = Date.parse('2026-12-04T10:00:00Z')
const FIN = Date.parse('2026-12-04T10:30:00Z')

const { prisma } = await import('../src/lib/db.ts')
const { enregistrerInfoRelais, lireRelancesOuvertes } = await import('../src/lib/liveclub/relais-reponse.ts')
const pur = await import('../src/lib/liveclub/relais-reponse-pur.ts')

const fin4 = (v) => `...${String(v).slice(-4)}`
let mots = []
const masquer = (s) => {
  if (MONTRER) return s
  let t = String(s)
  for (const m of mots) t = t.replace(new RegExp(`\\b${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), `${m[0].toUpperCase()}.`)
  return t
}

try {
  const relais = await prisma.$queryRaw`
    select telegram_id::text as id, nom, actif from public.cockpit_liveclub_relais where telegram_id::text like ${'%' + FIN_RELAIS}`
  if (relais.length !== 1) throw new Error(`relais finissant par ${FIN_RELAIS} : ${relais.length} trouve(s), 1 attendu`)
  const relaisId = Number(relais[0].id)
  const nomRelais = relais[0].nom
  mots.push(...pur.motsDuMembre({ nom: nomRelais, nomTelegram: null, pseudo: null }))
  console.log(`Relais ${fin4(relaisId)} (${masquer(nomRelais)}), actif : ${relais[0].actif}`)

  const fils = await prisma.$queryRaw`
    select id, messages, "escalatedAt" as escalade from public."SupportThread" where "telegramId" = ${relaisId}::bigint order by "updatedAt" desc`
  const candidats = []
  for (const f of fils) {
    for (const m of Array.isArray(f.messages) ? f.messages : []) {
      const t = Date.parse(m?.at ?? '')
      if (m?.role === 'user' && t >= DEBUT && t < FIN && typeof m.content === 'string' && !m.content.startsWith('[')) {
        candidats.push({ fil: f.id, escalade: f.escalade, at: m.at, texte: m.content })
      }
    }
  }
  if (candidats.length !== 1) throw new Error(`message du relais le 04/12 entre 11 h et 11 h 30 : ${candidats.length} trouve(s), 1 attendu`)
  const msg = candidats[0]
  console.log(`Message : fil ${msg.fil.slice(0, 8)}, ecrit le ${pur.dateParis(msg.at)} (Paris), ${msg.texte.length} caracteres ; fil en attente d'un humain depuis le ${msg.escalade ? pur.dateParis(new Date(msg.escalade).toISOString()) : '(non)'}`)

  const [relance] = await lireRelancesOuvertes(relaisId, { episodeId: EPISODE })
  if (!relance) throw new Error(`episode ${EPISODE} introuvable pour ce relais`)
  mots.push(...pur.motsDuMembre(relance))
  const ouvertes = await lireRelancesOuvertes(relaisId)
  const ep = await prisma.$queryRaw`
    select fait_le, cle_episode from public.cockpit_liveclub_relais_episodes where episode_id = ${EPISODE}`
  console.log(`Episode ${EPISODE} : motif ${relance.motif}, envoye le ${pur.dateParis(relance.envoyeLe)}, membre ${masquer(relance.nom ?? '?')} (${relance.membreId.slice(0, 8)}), ferme : ${ep[0].fait_le ? pur.dateParis(ep[0].fait_le.toISOString()) : 'non'}`)
  console.log(`Relances ouvertes de ce relais aujourd'hui : ${ouvertes.map(r => r.episodeId).join(', ') || 'aucune'}`)

  const decision = pur.analyserReponseRelais(msg.texte, ouvertes.length ? ouvertes : [relance])
  const categorie = pur.categorieInfoRelais(pur.partieAffirmative(msg.texte) || msg.texte)
  console.log(`Ce que le bot aurait fait : ${decision.type}${decision.type === 'noter' ? ` sur l'episode ${decision.relance.episodeId}` : decision.type === 'choisir' ? ` entre ${decision.relances.map(r => r.episodeId).join(', ')}` : ''} ; categorie : ${categorie} (${pur.LIBELLE_CATEGORIE_RELAIS[categorie]})`)

  const texteNote = pur.texteNoteRelais({ nomRelais, quand: msg.at, relance, categorie, texte: msg.texte })
  const deja = await prisma.$queryRaw`
    select count(*)::int as n from public.cockpit_membre_notes
    where membre_id = ${relance.membreId}::uuid and rubrique = ${pur.RUBRIQUE_NOTE_RELAIS} and texte = ${texteNote}`
  const traitee = await prisma.$queryRaw`
    select count(*)::int as n from public.cockpit_actions_traitees where membre_id = ${relance.membreId}::uuid and motif = ${ep[0].cle_episode}`
  console.log('')
  console.log(`Note (rubrique ${pur.RUBRIQUE_NOTE_RELAIS}) : ${deja[0].n > 0 ? 'DEJA ECRITE, rien a faire' : 'a ecrire'}`)
  console.log(`  ${masquer(texteNote)}`)
  console.log(`Fermeture de l'episode ${EPISODE} : ${ep[0].fait_le ? 'deja fermee' : 'fait_le = maintenant'} ; marque traitee : ${traitee[0].n > 0 ? 'deja posee' : `a poser (« ${masquer(pur.noteFermetureRelais(nomRelais, categorie))} »)`}`)
  console.log('Aucun message envoye, aucune alerte, aucun geste sur le membre.')

  if (!OUI) {
    console.log('\nA BLANC : rien ecrit. Relancer avec --oui pour ecrire.')
  } else {
    const issue = await enregistrerInfoRelais({ relaisId, nomRelais, episodeId: EPISODE, categorie, texte: msg.texte, quand: msg.at, fermer: true })
    console.log(`\nECRIT : ${JSON.stringify(issue)}`)
  }
} finally {
  await prisma.$disconnect()
}
