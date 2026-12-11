// LIVE CLUB INCLUS AVEC LA FORMATION « TRADER AUTONOME » (offre Noel 2026, go
// de Brice du 11/12). Chaque matin du 21 au 25/12, une tache planifiee le
// lance : les acheteurs de formation-complete (PayPal, ou Stripe) du 20/12
// 00:00 au 24/12 23:59:59, heure de Paris (academie_acces.debut), recoivent
// leurs 3 mois de Live Club par le geste du cockpit, accorderAccesBroker(motif
// 'formation') : ligne cockpit_liveclub_acces, jeton, mail de support@. Les 3
// mois partent de la premiere entree, a faire sous 60 jours.
// La fenetre est fixe : chaque passage reprend tous les achats deja faits, ce
// qui rattrape seul un matin manque.
//
// Jamais deux mails a la meme personne : un email qui a deja une ligne
// motif 'formation' (meme retiree) est ecarte AVANT l'appel (accorderAccesBroker
// renverrait l'invitation). Ecartes aussi : acces retires, achats d'essai (note
// « essai » ou « test » ; --avec-essais pour les prendre), doublons d'email.
// Stripe de Melanie : lecture seule (le geste verifie que la personne n'est pas
// deja abonnee) ; ce script n'y ecrit jamais.
//
// A blanc par defaut : compte et liste les achats, emails masques (a***@domaine).
// --ecrire : accorde, et affiche le resultat par adresse masquee.
//
// Lancement (depuis apps/journal-d-etude ou un worktree a jour, Node 22 par nvm ;
// tsx pour l'alias @/ de src/lib/liveclub/acces.ts) :
//   npx -y tsx --env-file=<apps/journal-d-etude>/.env.local scripts/noel-live-club-formation.mjs [--ecrire]
// Verification hors ligne : node scripts/verifier-noel-live-club-formation.mjs
import { prisma } from '../src/lib/db.ts'
import { accorderAccesBroker, MAX_EMAILS_PAR_LOT, prerequisAccesBroker } from '../src/lib/liveclub/acces.ts'
import {
  ACTEUR_NOEL, FENETRE_NOEL, NOTE_NOEL, OFFRE_FORMATION, SQL_ACHATS, libelleResultat, masquerEmail, trierAchats,
} from './noel-live-club-formation-pur.mjs'

const ecrire = process.argv.includes('--ecrire')
const avecEssais = process.argv.includes('--avec-essais')

let code = 0
try {
  const achats = await prisma.$queryRawUnsafe(
    SQL_ACHATS, OFFRE_FORMATION, FENETRE_NOEL.debut.toISOString(), FENETRE_NOEL.finExclue.toISOString())
  const { retenus, ecartes } = trierAchats(achats, { avecEssais })
  console.log(`Fenetre ${FENETRE_NOEL.debut.toISOString()} -> ${FENETRE_NOEL.finExclue.toISOString()} (exclue), offre ${OFFRE_FORMATION}`)
  console.log(`${achats.length} achat(s) dans la fenetre, ${retenus.length} a traiter, ${ecartes.length} ecarte(s)${ecrire ? '' : ' (a blanc)'}`)
  for (const a of retenus) console.log(`  A TRAITER ${new Date(a.debut).toISOString()} ${a.source} ${masquerEmail(a.email)}`)
  for (const a of ecartes) console.log(`  ecarte    ${new Date(a.debut).toISOString()} ${a.source} ${masquerEmail(a.email)} : ${a.raison}`)

  const manque = prerequisAccesBroker()
  if (manque) console.log(`PREREQUIS : ${manque}`)

  if (ecrire && retenus.length) {
    if (manque) {
      console.log('Rien accorde : il manque des variables (voir PREREQUIS).')
      code = 2
    } else {
      const emails = retenus.map(a => a.email)
      let accordes = 0, mails = 0, sansMail = 0, autres = 0
      for (let i = 0; i < emails.length; i += MAX_EMAILS_PAR_LOT) {
        const resultats = await accorderAccesBroker(emails.slice(i, i + MAX_EMAILS_PAR_LOT), {
          acteur: ACTEUR_NOEL, note: NOTE_NOEL, motif: 'formation',
        })
        for (const r of resultats) {
          console.log(`  ${libelleResultat(r)}`)
          if (r.resultat !== 'accorde') autres++
          else {
            accordes++
            if (r.emailEnvoye) mails++
            else if (!r.enchaine) sansMail++
          }
        }
      }
      console.log(`${accordes} accorde(s), ${mails} mail(s) parti(s), ${sansMail} accorde(s) SANS mail, ${autres} autre(s)`)
      // Code 1 : quelque chose a regarder (echec, deja abonne, mail pas parti).
      if (autres || sansMail) code = 1
    }
  } else if (ecrire) {
    console.log('Rien a accorder.')
  }
} catch (err) {
  console.error(`ERREUR : ${err instanceof Error ? err.message.slice(0, 300) : String(err).slice(0, 300)}`)
  code = 3
} finally {
  await prisma.$disconnect()
}
process.exitCode = code
