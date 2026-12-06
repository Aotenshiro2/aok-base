// ESSAI A BLANC du point du matin d'un compte du niveau animateur (05/12/2026), sur les vraies donnees :
// AUCUN envoi, AUCUNE reservation, AUCUNE ecriture en base. Il compose le texte que le compte
// recevrait demain matin (cron de 7 h UTC) et l'ECRIT dans le fichier donne en argument.
//   npx -y tsx --env-file=<.env.local du journal> scripts/essayer-digest-animateur.ts <fichier de sortie> [user_id]
// La console ne montre que des comptes et des codes (jamais un nom, un texte ni un montant).
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { prisma } from '../src/lib/db'
import { lireComptesAgent, preparerDigestAnimateur } from '../src/lib/digest-animateur'

const ADRIEN = '1220cab0-80e8-46d7-8614-6baf07ca6648'

async function main() {
  const sortie = process.argv[2]
  assert.ok(sortie, 'fichier de sortie manquant')
  const userId = process.argv[3] ?? ADRIEN

  const comptes = await lireComptesAgent()
  console.log(`comptes Agent AOK : ${comptes.equipe.length}, du niveau animateur : ${comptes.animateurs.length}`)
  assert.ok(comptes.animateurs.some(c => c.user_id === userId), 'ce compte n est pas un destinataire (niveau animateur hors allowlist, avec un compte Agent AOK)')
  console.log('ok  le compte est bien un destinataire')

  // Demain, 7 h UTC : l'heure du cron.
  const demain = new Date()
  demain.setUTCDate(demain.getUTCDate() + 1)
  demain.setUTCHours(7, 0, 0, 0)
  const p = await preparerDigestAnimateur(userId, comptes.equipe, demain)

  const entete = [
    `Essai a blanc du point du matin, compose le ${new Date().toISOString()} pour le ${p.jour} (cron de 7 h UTC).`,
    `Rien n'a ete envoye ni reserve. Lectures manquantes : ${p.lectures.length ? p.lectures.join(', ') : 'aucune'}.`,
    `Garde-fou : ${p.controle === null ? 'sans objet (rien a dire)' : p.controle.ok ? 'accepte' : `REFUSE (${p.controle.raison}), ce texte ne partirait pas`}.`,
    '',
    '----- texte -----',
  ]
  writeFileSync(sortie, `${entete.join('\n')}\n${p.texte ?? '(rien a dire : aucun message ne partirait)'}\n`, 'utf8')
  console.log(`texte : ${p.texte ? `${p.texte.split('\n').length} lignes` : 'aucun'}, garde-fou : ${p.controle === null ? 'sans objet' : p.controle.ok ? 'accepte' : `refuse (${p.controle.raison})`}, lectures manquantes : ${p.lectures.length}`)
}

main()
  .catch(err => { console.error(err instanceof Error ? err.message.split('\n')[0].slice(0, 200) : 'erreur'); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
