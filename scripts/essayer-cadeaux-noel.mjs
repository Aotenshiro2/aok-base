/**
 * ESSAI de la migration 20261203190000_academie_offres_cadeaux.sql et de
 * SQL_POSER_CADEAUX (src/lib/pilotage-requetes.ts) : le Premium Duo annuel
 * achete du 20/12/2026 0 h au 24/12/2026 23:59:59 (heure de Paris) ouvre la
 * Rediffusion des Lives (go de Brice du 03/12, carte noel-duo-rediffusion-0312).
 * Contre la vraie base, dans UNE transaction TOUJOURS ANNULEE (rien ne reste),
 * avec des comptes de test (uuid aleatoires, emails en exemple.invalid) :
 *   1. la migration, jouee deux fois (rejouable) : une ligne Duo annuel vers
 *      Rediffusion, RLS activee et forcee ;
 *   2. pour chaque date de debut d'abonnement, l'achat simule comme le fait
 *      synchroniserAbonnement : SQL_POSER_ABONNEMENT (le droit du Duo) puis
 *      SQL_POSER_CADEAUX ; puis SQL_ACCES (les droits lus par l'academie) :
 *      la Rediffusion est ouverte dans la fenetre (bornes comprises), pas hors ;
 *   3. rejouee, rien n'est cree ; le Duo mensuel n'offre rien ; la fin de
 *      l'abonnement (SQL_RETIRER_ABONNEMENT) laisse la Rediffusion.
 * Aucun appel a Stripe, aucun mail.
 *
 * Lancement (depuis apps/journal-d-etude) :
 *   node --env-file=.env.local scripts/essayer-cadeaux-noel.mjs [migration du 03/12] [migration du 11/12]
 * Sans chemin : ../../sites/Aoknowledgecom/supabase/migrations/... (checkout du workspace).
 * (11/12) L'ouverture est passee au 20/12 : 20261211210000_noel_ouverture_20_12.sql
 * est jouee apres celle du 03/12, les deux deux fois.
 */

import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'
import * as R from '../src/lib/pilotage-requetes.ts'
import { SQL_ACCES } from '../src/lib/academie/requetes.ts'

const MIGRATION = process.argv[2]
  ?? new URL('../../../sites/Aoknowledgecom/supabase/migrations/20261203190000_academie_offres_cadeaux.sql', import.meta.url)
const MIGRATION_20_12 = process.argv[3]
  ?? new URL('../../../sites/Aoknowledgecom/supabase/migrations/20261211210000_noel_ouverture_20_12.sql', import.meta.url)

// --- Decoupage : copie de appliquer-migration.mjs (pas de bloc $$ ici) ---
const decouper = (chemin) => readFileSync(chemin, 'utf8')
  .split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')
  .split(';').map((o) => o.trim()).filter(Boolean)
const ordres = [...decouper(MIGRATION), ...decouper(MIGRATION_20_12)]

class Annulation extends Error {}
let etapes = 0
const ok = (nom) => { etapes++; console.log(`ok  ${nom}`) }
const prisma = new PrismaClient()

const CAS = [
  ['2026-12-14T00:00:00+01:00', false, '14/12 a 0 h : ancienne ouverture, fermee'],
  ['2026-12-19T23:59:59+01:00', false, 'veille, derniere seconde'],
  ['2026-12-20T00:00:00+01:00', true, '20/12 a 0 h pile'],
  ['2026-12-22T15:30:00+01:00', true, 'milieu de la fenetre'],
  ['2026-12-24T23:59:59+01:00', true, '24/12 a 23:59:59'],
  ['2026-12-25T00:00:00+01:00', false, '25/12 a 0 h'],
  ['2026-12-03T12:00:00+01:00', false, 'aujourd hui (03/12)'],
]
const SUBS = []

try {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`set local lock_timeout = '5s'`)
    for (const o of ordres) await tx.$executeRawUnsafe(o)
    for (const o of ordres) await tx.$executeRawUnsafe(o)
    const lignes = await tx.$queryRawUnsafe(`select a.slug as achetee, g.slug as offerte, x.vente_debut, x.vente_fin
      from public.academie_offres_cadeaux x join public.academie_offres a on a.id = x.offre_id join public.academie_offres g on g.id = x.cadeau_offre_id`)
    assert.equal(lignes.length, 1)
    assert.equal(lignes[0].achetee, 'premium-duo-annuel')
    assert.equal(lignes[0].offerte, 'module-rediffusion-des-lives')
    assert.equal(new Date(lignes[0].vente_debut).toISOString(), '2026-12-19T23:00:00.000Z')
    assert.equal(new Date(lignes[0].vente_fin).toISOString(), '2026-12-24T22:59:59.000Z')
    const [rls] = await tx.$queryRawUnsafe(`select relrowsecurity as r, relforcerowsecurity as f from pg_class where oid = 'public.academie_offres_cadeaux'::regclass`)
    assert.deepEqual([rls.r, rls.f], [true, true])
    const [droits] = await tx.$queryRawUnsafe(`select has_table_privilege('anon', 'public.academie_offres_cadeaux', 'select') as anon,
      has_table_privilege('authenticated', 'public.academie_offres_cadeaux', 'select') as auth`)
    assert.deepEqual([droits.anon, droits.auth], [false, false])
    ok(`migrations du 03/12 et du 11/12 jouees deux fois (${ordres.length} ordres) : 1 ligne Duo annuel -> Rediffusion, 20/12 0 h -> 24/12 23:59:59 Paris, RLS activee et forcee, rien pour anon ni authenticated`)

    const fin = new Date(Date.now() + 400 * 24 * 3600 * 1000)
    const rediffusionOuverte = async (compte) => (await tx.$queryRawUnsafe(SQL_ACCES, compte, []))
      .some((l) => l.origine === 'acces' && l.slug === 'module-rediffusion-des-lives' && l.module_id)

    for (const [debut, attendu, nom] of CAS) {
      const compte = randomUUID()
      const email = `essai-${compte.slice(0, 8)}@exemple.invalid`
      const sub = `sub_essai${compte.replace(/-/g, '').slice(0, 16)}`
      SUBS.push(sub)
      assert.equal(await rediffusionOuverte(compte), false)
      const [duo] = await tx.$queryRawUnsafe(R.SQL_POSER_ABONNEMENT, compte, email, 'premium-duo-annuel', sub, 79, fin, null, 'essai', null)
      assert.equal(duo.cree, 1)
      const [c] = await tx.$queryRawUnsafe(R.SQL_POSER_CADEAUX, compte, email, 'premium-duo-annuel', sub, new Date(debut))
      assert.equal(c.crees, attendu ? 1 : 0, nom)
      assert.equal(await rediffusionOuverte(compte), attendu, nom)
      if (attendu) {
        const [l] = await tx.$queryRawUnsafe(`select a.source, a.reference, a.montant_eur, a.fin, a.paiement_id, a.cote, a.note from public.academie_acces a
          join public.academie_offres o on o.id = a.offre_id where o.slug = 'module-rediffusion-des-lives' and a.user_id = $1::uuid`, compte)
        assert.equal(l.source, 'stripe')
        assert.equal(l.reference, `cadeau:${sub}:module-rediffusion-des-lives`)
        assert.equal(l.montant_eur, null)
        assert.equal(l.fin, null)
        assert.equal(l.paiement_id, null)
        assert.equal(l.cote, 'brice')
        const [rejeu] = await tx.$queryRawUnsafe(R.SQL_POSER_CADEAUX, compte, email, 'premium-duo-annuel', sub, new Date(debut))
        assert.equal(rejeu.crees, 0)
        await tx.$queryRawUnsafe(R.SQL_RETIRER_ABONNEMENT, sub)
        assert.equal(await rediffusionOuverte(compte), true, 'la fin du Duo laisse la Rediffusion')
      }
      ok(`achat du Duo annuel, ${nom} (${debut}) : Rediffusion ${attendu ? 'OUVERTE' : 'fermee'}`)
    }

    const compte = randomUUID()
    const sub = `sub_essai${compte.replace(/-/g, '').slice(0, 16)}`
    SUBS.push(sub)
    await tx.$queryRawUnsafe(R.SQL_POSER_ABONNEMENT, compte, null, 'premium-duo-mensuel', sub, 8.99, fin, null, 'essai', null)
    const [m] = await tx.$queryRawUnsafe(R.SQL_POSER_CADEAUX, compte, null, 'premium-duo-mensuel', sub, new Date('2026-12-22T12:00:00+01:00'))
    assert.equal(m.crees, 0)
    assert.equal(await rediffusionOuverte(compte), false)
    ok('Duo MENSUEL achete dans la fenetre : rien d offert (seul le Duo annuel est dans la table)')

    throw new Annulation()
  }, { timeout: 30_000 })
} catch (err) {
  if (!(err instanceof Annulation)) throw err
}

const [reste] = await prisma.$queryRawUnsafe(`select count(*)::int as n from public.academie_acces where reference = any($1::text[]) or reference like any($2::text[])`,
  SUBS, SUBS.map((s) => `cadeau:${s}:%`))
assert.equal(reste.n, 0)
ok('transaction annulee : aucun acces de test n est reste')
await prisma.$disconnect()
console.log(`${etapes} etapes OK`)
