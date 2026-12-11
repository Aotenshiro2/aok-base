// RATTRAPAGE DES CODES DE LA SEANCE OFFERTE (offre Noel 2026, brief
// D:\7_Agents\briefs\2026-12-08-noel-code-seance-offerte.md). Le filet des deux
// chemins d'achat : les achats de la partie 2 faits du 20/12 00:00 au 24/12 23:59
// (heure de Paris, academie_acces.debut) qui n'ont pas encore de code recoivent
// le leur, avec la MEME reference que l'achat (« paypal:<commande> »,
// « stripe:<cs_...> ») : jamais deux codes pour un achat, meme si on le relance.
// Aucun mail n'est envoye : le membre voit son code dans « Mon coaching ».
//
// A blanc par defaut (liste les achats sans code, sans email ni nom). --ecrire pose les codes.
// Un achat dont la note parle d'essai ou de test est ecarte (--avec-essais pour le prendre).
//
// Lancement (depuis apps/journal-d-etude ou un worktree, avec les variables du journal) :
//   node --env-file=<apps/journal-d-etude>/.env.local scripts/rattrapage-codes-noel.mjs [--ecrire]
import { randomBytes } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { SQL_ACHATS_SANS_CODE, emettreCodeNoel } from '../src/lib/coaching/codes-noel-base.ts'
import { COACH_CODE_DEFAUT, OFFRE_CODE, genererCodeNoel } from '../src/lib/coaching/codes-noel-pur.ts'

const OFFRE_SMT_PARTIE_2 = 'module-la-formation-complete-partie-2'
const ecrire = process.argv.includes('--ecrire')
const avecEssais = process.argv.includes('--avec-essais')
const prisma = new PrismaClient()

try {
  const achats = await prisma.$queryRawUnsafe(SQL_ACHATS_SANS_CODE, OFFRE_SMT_PARTIE_2)
  const essai = a => /essai|test/i.test(a.note ?? '')
  const retenus = achats.filter(a => avecEssais || !essai(a))
  console.log(`${achats.length} achat(s) de la partie 2 dans la fenetre sans code, ${retenus.length} retenu(s)${ecrire ? '' : ' (a blanc)'}`)
  for (const a of achats) {
    const garde = retenus.includes(a)
    console.log(`  ${new Date(a.debut).toISOString()} ${a.reference.slice(0, 24)} ${a.user_id ? 'compte' : 'email'}${garde ? '' : ' ECARTE (essai)'}`)
  }
  if (ecrire) {
    let emis = 0
    for (const a of retenus) {
      const r = await emettreCodeNoel(prisma, {
        code: () => genererCodeNoel(randomBytes(8)), email: a.email, userId: a.user_id,
        offre: OFFRE_CODE, source: 'rattrapage', reference: a.reference, coach: COACH_CODE_DEFAUT,
      })
      console.log(`  ${a.reference.slice(0, 24)} : ${!r ? 'AUCUN EMAIL, rien pose' : r.cree ? 'code emis' : 'deja un code'}`)
      if (r?.cree) emis++
    }
    console.log(`${emis} code(s) emis`)
  }
} finally {
  await prisma.$disconnect()
}
