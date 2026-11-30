// Verification locale du RESUME DU MOIS (30/11/2026) : regles pures
// (src/lib/liveclub/resume-mensuel-pur.ts) et branchements (route du cron,
// trace d'envoi). Aucune base, aucun reseau.
// Lancement (Node 22) : node scripts/verifier-resume-mensuel.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { register } from 'node:module'

// Les imports relatifs sans extension du module pur ('./resume-entete-pur') : essai en .ts.
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  try { return await next(spec, ctx) } catch (err) {
    if (!(spec.startsWith('./') || spec.startsWith('../')) || !ctx.parentURL) throw err
    return next(new URL(spec + '.ts', ctx.parentURL).href, ctx)
  }
}`))

const {
  estPremierDuMoisParis, jourParisMensuel, moisAResumer, bornesDuMois, composerResumeMensuel, nettoyerTirets,
  compare, compareMontants, montantsEnClair, entreesHistoriqueMensuel, CHIFFRES_VIDES, NON_MESURE,
} = await import('../src/lib/liveclub/resume-mensuel-pur.ts')

let blocs = 0
const bloc = (nom, f) => { f(); blocs++; console.log(`ok  ${nom}`) }

bloc('1. declenchement le 1er seulement, jour de Paris, changement d heure compris', () => {
  // Cron a 7 h UTC : 8 h de Paris l'hiver, 9 h l'ete. Le 1er dans les deux cas.
  assert.equal(estPremierDuMoisParis('2026-12-01T07:00:00Z'), true)
  assert.equal(estPremierDuMoisParis('2027-07-01T07:00:00Z'), true)
  // Minuit de Paris : l'hiver UTC+1, l'ete UTC+2.
  assert.equal(estPremierDuMoisParis('2026-11-30T23:30:00Z'), true, '00 h 30 a Paris le 1er decembre')
  assert.equal(estPremierDuMoisParis('2026-11-30T22:30:00Z'), false, '23 h 30 a Paris le 30 novembre')
  assert.equal(estPremierDuMoisParis('2027-03-31T22:30:00Z'), true, 'heure d ete : 00 h 30 le 1er avril')
  assert.equal(estPremierDuMoisParis('2027-03-31T21:30:00Z'), false, 'heure d ete : 23 h 30 le 31 mars')
  // Les nuits du changement d'heure (28/03/2027 et 31/10/2027) ne sont jamais un 1er.
  assert.equal(estPremierDuMoisParis('2027-03-28T07:00:00Z'), false)
  assert.equal(estPremierDuMoisParis('2026-10-31T23:30:00Z'), true, 'fin octobre (heure d hiver) : 00 h 30 le 1er novembre')
  assert.equal(estPremierDuMoisParis('2026-10-31T22:59:00Z'), false)
  // Une annee entiere de crons a 7 h UTC : exactement 12 declenchements, tous le 1er.
  let n = 0
  for (let t = Date.parse('2027-01-01T07:00:00Z'); t < Date.parse('2028-01-01T00:00:00Z'); t += 86_400_000) {
    const iso = new Date(t).toISOString()
    if (estPremierDuMoisParis(iso)) { n++; assert.equal(jourParisMensuel(iso).slice(8), '01') }
  }
  assert.equal(n, 12)
})

bloc('2. bornes du mois precedent, janvier vers decembre de l annee d avant compris', () => {
  assert.deepEqual(moisAResumer('2026-12-01T07:00:00Z'), {
    courant: { mois: '2026-11', debut: '2026-11-01', fin: '2026-12-01', dernier: '2026-11-30' },
    precedent: { mois: '2026-10', debut: '2026-10-01', fin: '2026-11-01', dernier: '2026-10-31' },
  })
  const jan = moisAResumer('2027-01-01T07:00:00Z')
  assert.deepEqual(jan.courant, { mois: '2026-12', debut: '2026-12-01', fin: '2027-01-01', dernier: '2026-12-31' })
  assert.deepEqual(jan.precedent, { mois: '2026-11', debut: '2026-11-01', fin: '2026-12-01', dernier: '2026-11-30' })
  const fev = moisAResumer('2027-02-01T07:00:00Z')
  assert.deepEqual(fev.courant, { mois: '2027-01', debut: '2027-01-01', fin: '2027-02-01', dernier: '2027-01-31' })
  assert.deepEqual(fev.precedent, { mois: '2026-12', debut: '2026-12-01', fin: '2027-01-01', dernier: '2026-12-31' })
  assert.equal(bornesDuMois('2027-02-01').dernier, '2027-02-28')
  assert.equal(bornesDuMois('2028-02-01').dernier, '2028-02-29', 'annee bissextile')
  // Minuit 30 de Paris le 1er janvier (23 h 30 UTC le 31/12) : deja le mois de decembre a resumer.
  assert.equal(moisAResumer('2026-12-31T23:30:00Z').courant.mois, '2026-12')
})

bloc('3. pas de double envoi : ligne du mois reservee avant tout envoi, table absente = rien', () => {
  const src = readFileSync(new URL('../src/lib/liveclub/resume-mensuel.ts', import.meta.url), 'utf8')
  const iPasLe1er = src.indexOf("return bilan('pas_le_1er')")
  const iPremiereLecture = src.indexOf('prisma.$queryRaw', src.indexOf('export async function resumeMensuel'))
  assert.ok(iPasLe1er > 0 && iPasLe1er < iPremiereLecture, 'hors du 1er : rien n est lu')
  const iDeja = src.indexOf('from public.cockpit_resumes_mensuels where mois')
  const iReserve = src.indexOf('on conflict (mois) do nothing')
  const iEnvoi = src.indexOf("tgCockpit('sendMessage'")
  assert.ok(iDeja > 0 && iReserve > iDeja && iEnvoi > iReserve, 'lecture de la trace, reservation, puis envoi')
  assert.match(src, /if \(n === 0\) return bilan\('deja_fait'/)
  assert.match(src, /relationAbsente\(err\)\) throw err[\s\S]{0,200}return bilan\('table_absente'/)
  // La migration vit dans le workspace (depuis apps/journal-d-etude ou depuis un worktree a cote).
  const fichierMigration = 'sites/Aoknowledgecom/supabase/migrations/20261130200000_cockpit_resumes_mensuels.sql'
  const migration = ['../../../', '../../../Aoknowledge/']
    .map(p => { try { return readFileSync(new URL(p + fichierMigration, import.meta.url), 'utf8') } catch { return null } })
    .find(Boolean)
  if (migration) assert.match(migration, /mois\s+date not null primary key/)
  else console.log('    (migration introuvable depuis ce dossier : non verifiee)')
  // La route : avant le passage, sans bloquer plus de 20 s.
  const route = readFileSync(new URL('../src/app/api/cron/liveclub/route.ts', import.meta.url), 'utf8')
  assert.ok(route.indexOf('resumeMensuel()') > 0 && route.indexOf('resumeMensuel()') < route.indexOf('passageQuotidien()'))
  assert.match(route, /20_000/)
})

const bornes = moisAResumer('2026-12-01T07:00:00Z')
const nov = {
  membres: { entres: 31, sortis: 14, fin: 103 },
  argent: {
    ventes: [{ offre: 'Live Club', centimes: 757368, devise: 'EUR' }, { offre: 'Offre — test – x', centimes: 100, devise: 'EUR' }],
    rembourses: [], paypalJusquau: '2026-11-21',
  },
  portes: {
    parrainages: 5, commissionsParrains: [{ centimes: 9504, devise: 'EUR' }], accesBroker: 5,
    commissionsBroker: [{ centimes: 182400, devise: 'EUR' }, { centimes: 123500, devise: 'USD' }],
    depotsPerdus: 1, montantPerdu: [{ centimes: 59100, devise: 'EUR' }],
  },
  academie: { leconsTerminees: 347, eleves: 38, vendus: 0, rouverts: 79 },
  audience: { total: 4975, ecart: 15, releve: '2026-11-30', tiktok: true, tiktokHorsEcart: true, skool: 368 },
  comptes: { fin: 139, crees: 99, connectes30j: 112 },
  support: { fils: 47 },
}
const oct = {
  membres: { entres: 22, sortis: 90, fin: 86 },
  argent: { ventes: [{ offre: 'Live Club', centimes: 649768, devise: 'EUR' }], rembourses: [{ centimes: 599, devise: 'EUR' }], paypalJusquau: '2026-11-21' },
  portes: { parrainages: 2, commissionsParrains: [{ centimes: 3960, devise: 'EUR' }], accesBroker: 7, commissionsBroker: [{ centimes: 40000, devise: 'EUR' }], depotsPerdus: 0, montantPerdu: [] },
  academie: { leconsTerminees: null, eleves: null, vendus: 1, rouverts: 85 },
  audience: { total: 4594, ecart: null, releve: '2026-10-26', tiktok: false, tiktokHorsEcart: false, skool: 329 },
  comptes: { fin: 40, crees: 9, connectes30j: null },
  support: { fils: 84 },
}

bloc('4. texte : sans tiret long ni demi-cadratin, une idee par ligne, ce mois (mois d avant, ecart)', () => {
  const t = composerResumeMensuel({ courant: nov, precedent: oct, bornes })
  assert.doesNotMatch(t, /[–—]/)
  assert.equal(nettoyerTirets('a — b – c'), 'a - b - c')
  const l = t.split('\n')
  assert.equal(l[0], 'Le mois de novembre 2026')
  assert.ok(l.includes('- Entrés : 31 (octobre : 22, +9)'))
  assert.ok(l.includes('- Sortis : 14 (octobre : 90, -76)'))
  assert.ok(l.includes('- Solde : +17 (octobre : -68)'))
  assert.ok(l.includes('- Total au 30 novembre : 103 (31 octobre : 86, +17)'))
  assert.ok(l.includes('- Live Club : 7 573,68 € (octobre : 6 497,68 €, +1 076 €)'))
  assert.ok(l.includes('- Remboursé : 0 € (octobre : 5,99 €, -5,99 €)'))
  assert.ok(l.includes("- PayPal lu jusqu'au 21 novembre seulement (synchro une fois par semaine)."))
  assert.ok(l.includes('- Commissions broker dues : 1 824 € et 1 235 USD (octobre : 400 €)'), 'deux devises : pas d ecart invente')
  assert.ok(l.includes('- Dépôts perdus : 1, 591 € (octobre : 0)'))
  assert.ok(l.includes('- Sur le mois, hors TikTok (suivi depuis peu) : +15 (octobre : non mesuré)'))
  assert.ok(l.includes('- Abonnés au 30 novembre : 4 975'))
  assert.ok(l.includes('- 6 comptes : YouTube (Brice, Mélanie, Yes Indeed), Instagram, TikTok, Kit'))
  assert.ok(l.includes('- Skool, hors du total (communauté fermée le 08/11) : 368'))
  assert.ok(!l.includes('Kit, Skool'))
  // Comptes AOK : connectes sur 30 jours non mesurable pour octobre (seule la derniere connexion est gardee).
  assert.ok(l.includes('Comptes AOK (un compte ouvre toutes les apps)'))
  assert.ok(l.includes('- Comptes au 30 novembre : 139 (31 octobre : 40, +99)'))
  assert.ok(l.includes('- Créés dans le mois : 99 (octobre : 9, +90)'))
  assert.ok(l.includes('- Connectés sur les 30 derniers jours : 112 (octobre : non mesuré)'))
  // Lecons non suivies en octobre : « non mesuré », jamais 0 ni un ecart.
  assert.ok(l.includes('- Leçons terminées : 347 (octobre : non mesuré)'))
  assert.ok(l.includes('- Élèves qui en ont terminé une : 38 (octobre : non mesuré)'))
  // Acces en personnes, ventes a part des reouvertures (promo d'ete 2025, reprise Skool).
  assert.ok(l.includes('- Accès vendus (personnes) : 0 (octobre : 1, -1)'))
  assert.ok(l.includes('- Accès rouverts ou repris, sans vente du mois (personnes) : 79 (octobre : 85, -6)'))
  const sansSuivi = composerResumeMensuel({ courant: { ...nov, academie: { ...nov.academie, leconsTerminees: null, eleves: null } }, precedent: oct, bornes })
  assert.ok(sansSuivi.includes('- Leçons terminées : non mesuré'))
  assert.ok(l.every(x => x.length < 120), 'lignes courtes')
  // Le texte tient dans un message Telegram.
  assert.ok(t.length < 4096)
  // Deux offres : un total ; une seule offre les deux mois : pas de total qui la repete.
  assert.ok(l.some(x => x.startsWith('- Total : ')))
  const seule = composerResumeMensuel({ courant: { ...nov, argent: { ...nov.argent, ventes: [nov.argent.ventes[0]] } }, precedent: oct, bornes })
  assert.ok(!seule.includes('- Total : ') && seule.includes('- Live Club : 7 573,68 €'))
})

bloc('5. lecture ratee = « non mesuré », jamais un chiffre devine', () => {
  const t = composerResumeMensuel({ courant: { ...nov, argent: null, audience: null }, precedent: CHIFFRES_VIDES, bornes })
  assert.match(t, /Argent encaissé\n- non mesuré/)
  assert.match(t, /Audience, tous réseaux\n- non mesuré/)
  assert.ok(t.includes('- Comptes au 30 novembre : 139 (31 octobre : non mesuré)'))
  assert.ok(t.includes(`- Entrés : 31 (octobre : ${NON_MESURE})`))
  assert.ok(t.includes("- Passés à l'équipe, restés sans réponse : non mesuré"))
  assert.equal(compare(3, null, 'octobre'), '3 (octobre : non mesuré)')
  assert.equal(compareMontants([], [], 'octobre'), '0 € (octobre : 0 €, 0 €)')
  assert.equal(montantsEnClair([{ centimes: 100, devise: 'eur' }, { centimes: 250, devise: 'EUR' }]), '3,50 €')
})

bloc('6. historique de l agent : un identifiant par mois', () => {
  const h = entreesHistoriqueMensuel('x', '2026-11')
  assert.deepEqual(h.map(e => e.id), ['resume-mensuel-2026-11', 'resume-mensuel-2026-11-texte'])
})

console.log(`\n${blocs} blocs ok`)
