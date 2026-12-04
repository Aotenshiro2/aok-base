/**
 * ESSAI de la migration 20261204200000_pilotage_partage_imports.sql (imports
 * confies et file d'attente de Pilotage, 04/12/2026) contre la vraie base, dans
 * UNE transaction TOUJOURS ANNULEE (rien ne reste) :
 *   1. la migration, jouee deux fois (rejouable) ;
 *   2. un document FICTIF (compte de test aleatoire, aucune donnee de membre) :
 *      file 'attente' accepte, 'autre' refuse ; un accord, son upsert (la
 *      requete de poserPartage), une ouverture, le reglage ;
 *   3. le document retire : accord et ouvertures partent avec (cascade) ;
 *   4. RLS active, aucun droit pour anon ni authenticated.
 * Puis on verifie hors transaction que les tables n'existent pas (si la
 * migration n'etait pas encore appliquee).
 *
 * Lancement (depuis le worktree du journal) :
 *   node --env-file=.env.local scripts/essayer-migration-partage-imports.mjs
 */

import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'

const FICHIER = new URL('../prisma/migrations-manual/20261204200000_pilotage_partage_imports.sql', import.meta.url)

function decouper(sql) {
  const ordres = []; let courant = ''; let tag = null; let i = 0
  while (i < sql.length) {
    if (!tag) {
      const dollar = /^\$[A-Za-z_]*\$/.exec(sql.slice(i))
      if (dollar) { tag = dollar[0]; courant += tag; i += tag.length; continue }
      if (sql[i] === ';') { if (courant.trim()) ordres.push(courant.trim()); courant = ''; i += 1; continue }
      courant += sql[i]; i += 1
    } else {
      if (sql.startsWith(tag, i)) { courant += tag; i += tag.length; tag = null; continue }
      courant += sql[i]; i += 1
    }
  }
  if (courant.trim()) ordres.push(courant.trim())
  return ordres
}

const sql = readFileSync(FICHIER, 'utf8').split('\n').filter(l => !l.trim().startsWith('--')).join('\n')
const ordres = decouper(sql)
console.log(`${ordres.length} ordres dans la migration`)

const prisma = new PrismaClient()
const ANNULER = new Error('ANNULATION VOULUE')
const existe = async (db, t) => (await db.$queryRawUnsafe(`select to_regclass('public."${t}"') is not null as ok`))[0].ok

try {
  const avant = await existe(prisma, 'PartageImport')
  console.log('PartageImport avant :', avant ? 'existe' : 'absente')
  try {
    await prisma.$transaction(async tx => {
      for (const passe of [1, 2]) {
        for (const o of ordres) await tx.$executeRawUnsafe(o)
        console.log(`ok   migration jouee (passe ${passe})`)
      }
      const userId = randomUUID()
      const id = randomUUID()
      await tx.$executeRawUnsafe(
        `insert into "DocumentPilotage" ("id","userId","nom","type","taille","chemin","lectureType","file")
         values ($1,$2,'essai.xyz','application/octet-stream',10,$3,'non-lu','attente')`, id, userId, `essai/${id}`)
      const [doc] = await tx.$queryRawUnsafe(`select "file", "resolu", "lectureNuit" from "DocumentPilotage" where "id" = $1`, id)
      assert.deepEqual(doc, { file: 'attente', resolu: false, lectureNuit: null })
      console.log('ok   document fictif en file, resolu false par defaut')

      await tx.$executeRawUnsafe('savepoint s1')
      await assert.rejects(tx.$executeRawUnsafe(`update "DocumentPilotage" set "file" = 'autre' where "id" = $1`, id))
      await tx.$executeRawUnsafe('rollback to savepoint s1')
      console.log("ok   file = 'autre' refuse")

      const poser = () => tx.$queryRawUnsafe(
        `insert into "PartageImport" ("documentId","userId","nature","attente","precision","auto","accordLe","jusquAu","resoluLe")
         select d."id", d."userId", $3, $4::text[], $5, false, now(), now() + interval '90 days', null
         from "DocumentPilotage" d where d."id" = $1 and d."userId" = $2
         on conflict ("documentId") do update set "nature" = excluded."nature", "attente" = excluded."attente",
           "precision" = excluded."precision", "accordLe" = now(), "jusquAu" = excluded."jusquAu", "resoluLe" = null
         returning "jusquAu", (select d2."nom" from "DocumentPilotage" d2 where d2."id" = "PartageImport"."documentId") as nom`,
        id, userId, 'trades', ['journal'], 'essai')
      const r1 = await poser()
      assert.equal(r1.length, 1)
      assert.equal(r1[0].nom, 'essai.xyz')
      const r2 = await poser()
      assert.equal(r2.length, 1)
      const autre = await tx.$queryRawUnsafe(
        `insert into "PartageImport" ("documentId","userId","jusquAu") select d."id", d."userId", now()
         from "DocumentPilotage" d where d."id" = $1 and d."userId" = $2 returning 1`, id, randomUUID())
      assert.equal(autre.length, 0)
      console.log("ok   accord pose puis renouvele (upsert) ; un autre compte ne pose rien")

      await tx.$executeRawUnsafe('savepoint s2')
      await assert.rejects(tx.$executeRawUnsafe(`update "PartageImport" set "nature" = 'x' where "documentId" = $1`, id))
      await tx.$executeRawUnsafe('rollback to savepoint s2')
      await tx.$executeRawUnsafe('savepoint s3')
      await assert.rejects(tx.$executeRawUnsafe(`update "PartageImport" set "attente" = array['tout'] where "documentId" = $1`, id))
      await tx.$executeRawUnsafe('rollback to savepoint s3')
      console.log('ok   nature et attente hors liste refusees')

      await tx.$executeRawUnsafe(`insert into "PartageImportOuverture" ("documentId","par") values ($1,'essai')`, id)
      await tx.$executeRawUnsafe(
        `insert into "PartageImportReglage" ("userId","toujours") values ($1,true)
         on conflict ("userId") do update set "toujours" = excluded."toujours", "majLe" = now()`, userId)
      await tx.$executeRawUnsafe(`delete from "DocumentPilotage" where "id" = $1`, id)
      const [{ p, o }] = await tx.$queryRawUnsafe(
        `select (select count(*)::int from "PartageImport" where "documentId" = $1) as p,
                (select count(*)::int from "PartageImportOuverture" where "documentId" = $1) as o`, id)
      assert.deepEqual({ p, o }, { p: 0, o: 0 })
      console.log('ok   document retire : accord et ouvertures retires (cascade)')

      const rls = await tx.$queryRawUnsafe(
        `select c.relname, c.relrowsecurity as rls,
           has_table_privilege('anon', c.oid, 'select') as anon, has_table_privilege('authenticated', c.oid, 'select') as auth
         from pg_class c where c.relname in ('PartageImport','PartageImportOuverture','PartageImportReglage') order by 1`)
      assert.equal(rls.length, 3)
      for (const r of rls) assert.deepEqual({ rls: r.rls, anon: r.anon, auth: r.auth }, { rls: true, anon: false, auth: false }, r.relname)
      console.log('ok   RLS active, rien pour anon ni authenticated')
      throw ANNULER
    }, { timeout: 60_000 })
  } catch (err) {
    if (err !== ANNULER) throw err
    console.log('ok   transaction annulee')
  }
  assert.equal(await existe(prisma, 'PartageImport'), avant)
  console.log('ok   base inchangee apres annulation')
} finally {
  await prisma.$disconnect()
}
