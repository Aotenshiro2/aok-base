// Cours libres (lot 1, 06/12/2026) : accès à la base. Tables "CoursLibre" et
// "CoursLibreEpisode", colonne Message."positionSec" (migration
// prisma/migrations-manual/20261206180000_cours_libre.sql). Tout passe en SQL
// brut et tolère leur absence, comme Message."rangement" : tant que la
// migration n'est pas appliquée, la synchronisation du Carnet passe, « Mes
// cours » n'affiche pas de formation libre, GET /api/folders ne marque rien.
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { estAbsente } from '@/lib/journal-du-jour-pur'
import {
  construireFormationsLibres, formationVide,
  type CoursLibreLigne, type EpisodeLigne, type FolderFormation, type FolderLigne, type FormationLibre, type NoteLigne, type PlateformeLibre,
} from '@/lib/cours-libre-pur'

function absente(err: unknown): boolean {
  return estAbsente(err, 'CoursLibre') || estAbsente(err, 'positionSec')
}

function signaler(quoi: string, err: unknown) {
  if (!absente(err)) console.error(`[cours-libre] ${quoi}`, err)
}

/** Dossier du Carnet marqué « formation » (sans moduleSlug) : crée ou met à
 *  jour le cours libre du membre pour ce dossier. Un cours retiré (deletedAt)
 *  n'est pas ressuscité. Ne jette jamais. */
export async function upsertDepuisCarnet(userId: string, ff: FolderFormation): Promise<boolean> {
  try {
    await prisma.$executeRaw`
      insert into public."CoursLibre" ("userId", "titre", "plateforme", "url", "folderId", "origine")
      values (${userId}, ${ff.nom}, ${ff.plateforme}, ${ff.url ?? null}, ${ff.folderId}, 'carnet')
      on conflict ("userId", "folderId") where "folderId" is not null do update set
        "titre" = excluded."titre",
        "plateforme" = excluded."plateforme",
        "url" = coalesce(excluded."url", "CoursLibre"."url"),
        "modifieLe" = now()
      where "CoursLibre"."deletedAt" is null`
    return true
  } catch (err) {
    signaler('upsert depuis le Carnet', err)
    return false
  }
}

/** Instant de la vidéo de chaque bloc d'une note synchronisée, par
 *  extensionMessageId. Ne jette jamais. */
export async function ecrirePositions(noteId: string, liste: { ext: string; p: number }[]): Promise<boolean> {
  if (liste.length === 0) return false
  try {
    await prisma.$executeRaw`
      update public."Message" as m set "positionSec" = x.p
      from jsonb_to_recordset(${JSON.stringify(liste)}::jsonb) as x(ext text, p int)
      where m."noteId" = ${noteId} and m."extensionMessageId" = x.ext`
    return true
  } catch (err) {
    signaler('écriture des positions', err)
    return false
  }
}

/** Les dossiers du membre qui portent une formation libre (GET /api/folders). */
export async function dossiersFormation(userId: string): Promise<Set<string>> {
  try {
    const rows = await prisma.$queryRaw<{ folderId: string }[]>`
      select "folderId" from public."CoursLibre"
      where "userId" = ${userId} and "deletedAt" is null and "folderId" is not null`
    return new Set(rows.map(r => r.folderId))
  } catch (err) {
    signaler('lecture des dossiers', err)
    return new Set()
  }
}

async function lignesCours(userId: string, id?: string): Promise<CoursLibreLigne[]> {
  const rows = await prisma.$queryRaw<{ id: string; titre: string; plateforme: string; url: string | null; folderId: string | null; origine: string; creeLe: Date }[]>`
    select id::text as id, titre, plateforme, url, "folderId", origine, "creeLe"
    from public."CoursLibre"
    where "userId" = ${userId} and "deletedAt" is null ${id ? Prisma.sql`and id = ${id}::uuid` : Prisma.empty}
    order by "creeLe" asc`
  return rows.map(r => ({ ...r, creeLe: r.creeLe.toISOString() }))
}

/** Les formations libres du membre pour « Mes cours ». Tables absentes : []. */
export async function formationsLibres(userId: string): Promise<FormationLibre[]> {
  try {
    const cours = await lignesCours(userId)
    if (cours.length === 0) return []
    const ids = cours.map(c => c.id)
    const [episodes, folders, notes] = await Promise.all([
      prisma.$queryRaw<EpisodeLigne[]>`
        select id::text as id, "coursId"::text as "coursId", ordre, titre, "titreAnglais", url, section
        from public."CoursLibreEpisode" where "coursId" = any(${ids}::uuid[])`,
      prisma.folder.findMany({ where: { userId }, select: { id: true, name: true, parentId: true } }),
      lireNotes(userId, cours),
    ])
    return construireFormationsLibres(cours, episodes, notes, folders as FolderLigne[])
  } catch (err) {
    signaler('lecture des formations', err)
    return []
  }
}

/** Les notes qui peuvent tomber dans une formation libre : celles des dossiers
 *  des formations (et de leurs sous-dossiers), et celles rattachées à la main. */
async function lireNotes(userId: string, cours: CoursLibreLigne[]): Promise<NoteLigne[]> {
  const racines = cours.map(c => c.folderId).filter((x): x is string => !!x)
  const sous = racines.length
    ? (await prisma.folder.findMany({ where: { userId, parentId: { in: racines } }, select: { id: true } })).map(f => f.id)
    : []
  const dossiers = [...racines, ...sous]
  const ids = cours.map(c => c.id)
  const parDossier = dossiers.length
    ? prisma.note.findMany({
        where: { userId, deletedAt: null, folderId: { in: dossiers } },
        select: { id: true, title: true, folderId: true, sourceUrl: true, cours: true, createdAt: true, firstSyncAt: true },
        take: 3000,
      })
    : Promise.resolve([])
  const aLaMain = prisma.$queryRaw<{ id: string }[]>`
    select id from public."Note"
    where "userId" = ${userId} and "deletedAt" is null and cours ->> 'coursLibreId' = any(${ids}::text[])
    limit 3000`.then(rows => rows.length
      ? prisma.note.findMany({
          where: { id: { in: rows.map(r => r.id) } },
          select: { id: true, title: true, folderId: true, sourceUrl: true, cours: true, createdAt: true, firstSyncAt: true },
        })
      : [])
  const [a, b] = await Promise.all([parDossier, aLaMain])
  const parId = new Map([...a, ...b].map(n => [n.id, n]))
  return [...parId.values()].map(n => ({
    id: n.id, titre: n.title, folderId: n.folderId, sourceUrl: n.sourceUrl, cours: n.cours,
    date: (n.createdAt ?? n.firstSyncAt).toISOString(),
  }))
}

/** Geste « Ajouter une formation » : crée un cours libre (origine 'journal'). */
export async function creerFormation(userId: string, f: { titre: string; plateforme: PlateformeLibre; url: string | null }): Promise<FormationLibre | null> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    insert into public."CoursLibre" ("userId", "titre", "plateforme", "url", "origine")
    values (${userId}, ${f.titre}, ${f.plateforme}, ${f.url}, 'journal')
    returning id::text as id`
  if (!rows[0]) return null
  const [c] = await lignesCours(userId, rows[0].id)
  return c ? formationVide(c) : null
}

/** Ajoute un épisode à la fin d'une formation du membre. null si elle n'est
 *  pas à lui ou a été retirée. */
export async function ajouterEpisode(userId: string, coursId: string, e: { titre: string; url: string | null; titreAnglais: string | null; section: string | null }) {
  const rows = await prisma.$queryRaw<EpisodeLigne[]>`
    insert into public."CoursLibreEpisode" ("coursId", "ordre", "titre", "titreAnglais", "url", "section")
    select c.id, coalesce((select max(ordre) + 1 from public."CoursLibreEpisode" where "coursId" = c.id), 1),
           ${e.titre}, ${e.titreAnglais}, ${e.url}, ${e.section}
    from public."CoursLibre" c
    where c.id = ${coursId}::uuid and c."userId" = ${userId} and c."deletedAt" is null
    returning id::text as id, "coursId"::text as "coursId", ordre, titre, "titreAnglais", url, section`
  if (!rows[0]) return null
  await prisma.$executeRaw`update public."CoursLibre" set "modifieLe" = now() where id = ${coursId}::uuid`
  return rows[0]
}

/** Retirer une formation : deletedAt, jamais de suppression dure. */
export async function retirerFormation(userId: string, coursId: string): Promise<boolean> {
  const n = await prisma.$executeRaw`
    update public."CoursLibre" set "deletedAt" = now(), "modifieLe" = now()
    where id = ${coursId}::uuid and "userId" = ${userId} and "deletedAt" is null`
  return n > 0
}
