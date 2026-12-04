// Accès à la table TagSens : le sens qu'un membre donne à un de ses concepts
// sigles (04/12/2026, src/lib/sens-sigles-pur.ts).
//
// Requêtes BRUTES ($queryRaw / $executeRaw) et non `prisma.tagSens` : le client
// Prisma du poste est partagé entre worktrees (node_modules en lien symbolique)
// et ne doit pas être régénéré depuis une branche ; le modèle TagSens est au
// schéma pour la migration et pour le client que Vercel génère au build. Le jour
// où le client le connaît partout, ces requêtes peuvent passer au client typé.
//
// Table absente (migration pas appliquée) : lecture = « table absente, aucune
// réponse », écriture = false. Rien ne jette vers la page.
import { randomUUID } from 'node:crypto'
import { prisma } from '@/lib/db'
import { estTableTagSensAbsente, regrouperSensLibres, type ReponseSens, type SigleDeclare } from '@/lib/sens-sigles-pur'

/** La réponse du membre pour ce concept, et si la table existe. Une erreur autre
 *  que la table absente se lit aussi « table absente » : la question ne s'affiche
 *  pas plutôt que de proposer un bouton qui échouerait. */
export async function lireSens(userId: string, tagId: string): Promise<{ tablePresente: boolean; reponse: ReponseSens | null }> {
  try {
    const rows = await prisma.$queryRaw<{ termeId: string | null; sensLibre: string | null }[]>`
      select "termeId", "sensLibre" from public."TagSens"
      where "userId" = ${userId} and "tagId" = ${tagId}
      limit 1`
    const r = rows[0]
    return { tablePresente: true, reponse: r ? { termeId: r.termeId, sensLibre: r.sensLibre } : null }
  } catch (err) {
    if (!estTableTagSensAbsente(err)) console.error('[sens-sigles] lecture', err)
    return { tablePresente: false, reponse: null }
  }
}

/** Pose (ou remplace) la réponse. L'appelant a vérifié que le tag est au membre.
 *  false si la table manque. */
export async function poserSens(userId: string, tagId: string, r: ReponseSens): Promise<boolean> {
  try {
    await prisma.$executeRaw`
      insert into public."TagSens" ("id", "userId", "tagId", "termeId", "sensLibre", "createdAt", "updatedAt")
      values (${randomUUID()}, ${userId}, ${tagId}, ${r.termeId}, ${r.sensLibre}, now(), now())
      on conflict ("userId", "tagId") do update
        set "termeId" = excluded."termeId", "sensLibre" = excluded."sensLibre", "updatedAt" = now()`
    return true
  } catch (err) {
    if (estTableTagSensAbsente(err)) return false
    throw err
  }
}

/** Efface la réponse (« changer » : on lui repose la question). */
export async function effacerSens(userId: string, tagId: string): Promise<boolean> {
  try {
    await prisma.$executeRaw`
      delete from public."TagSens" where "userId" = ${userId} and "tagId" = ${tagId}`
    return true
  } catch (err) {
    if (estTableTagSensAbsente(err)) return false
    throw err
  }
}

/** Équipe : les sens « Autre chose » écrits par les membres, regroupés par sigle,
 *  comptés en membres distincts, sans nom ni email. null si la table manque. */
export async function sensLibresDeclares(): Promise<SigleDeclare[] | null> {
  try {
    const rows = await prisma.$queryRaw<{ nom: string; sensLibre: string | null; userId: string }[]>`
      select t.name as nom, s."sensLibre", s."userId"
      from public."TagSens" s
      join public."Tag" t on t.id = s."tagId"
      where s."sensLibre" is not null`
    return regrouperSensLibres(rows)
  } catch (err) {
    if (!estTableTagSensAbsente(err)) console.error('[sens-sigles] équipe', err)
    return null
  }
}
