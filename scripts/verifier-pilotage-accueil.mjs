// Accueil par dialogue de Pilotage, lot 1 (04/12/2026) : la route
// POST /api/pilotage/accueil. Fonctions pures (corps, plafonds, debut du jour a
// Paris, alternance des messages, nettoyage de la proposition), puis lecture du
// code de la route (Bearer, CORS, 429, fil borne au userId et a l'app, aucune
// ecriture du profil, trace AiUsage) et du modele bon marche par defaut.
// Aucune base, aucun reseau.
// node scripts/verifier-pilotage-accueil.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const A = await import('../src/lib/pilotage-accueil-pur.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')

bloc('plafonds resserres le 04/12 : 20 messages, 3 fils par mois, 1 000 caracteres, max_tokens 500', () => {
  assert.equal(A.MAX_MESSAGES_FIL, 20)
  assert.equal(A.MAX_FILS_MOIS, 3)
  assert.equal(A.MAX_LONGUEUR_MESSAGE, 1000)
  assert.equal(A.MAX_TOKENS_ACCUEIL, 500)
  assert.equal(A.filsDuMoisAtteints(2), false)
  assert.equal(A.filsDuMoisAtteints(3), true)
  assert.equal(A.APP_ACCUEIL, 'pilotage-accueil')
})

bloc('corps : message requis, coupe a 1 000, threadId facultatif', () => {
  assert.equal(A.lireCorps(null).ok, false)
  assert.equal(A.lireCorps({ message: '   ' }).ok, false)
  const ok = A.lireCorps({ message: ' Salut ', threadId: 'abc' })
  assert.deepEqual(ok, { ok: true, message: 'Salut', threadId: 'abc' })
  assert.equal(A.lireCorps({ message: 'a'.repeat(1000) }).ok, true)
  const trop = A.lireCorps({ message: 'a'.repeat(2001) })
  assert.equal(trop.ok, false)
  assert.match(trop.erreur, /1000 caractères/)
  assert.equal(A.lireCorps({ message: 'x', threadId: 3 }).threadId, null)
})

bloc('plafond du fil : 19 messages du membre passent, 20 bloquent ; les reponses ne comptent pas', () => {
  const fil = k => Array.from({ length: k }, () => [{ role: 'user', content: 'q', at: '' }, { role: 'assistant', content: 'r', at: '' }]).flat()
  assert.equal(A.filPlein(fil(19)), false)
  assert.equal(A.filPlein(fil(20)), true)
  assert.equal(A.messagesDuMembre(fil(5)), 5)
  assert.equal(A.filsDuMoisAtteints(2), false)
  assert.equal(A.filsDuMoisAtteints(3), true)
})

bloc('debut du jour a Paris : hiver UTC+1, ete UTC+2, juste apres minuit', () => {
  assert.equal(A.debutJourParis(new Date('2026-12-04T15:30:00Z')).toISOString(), '2026-12-03T23:00:00.000Z')
  assert.equal(A.debutJourParis(new Date('2026-07-10T08:00:00Z')).toISOString(), '2026-07-09T22:00:00.000Z')
  // 23 h 30 UTC le 04/12 = 00 h 30 le 05/12 a Paris
  assert.equal(A.debutJourParis(new Date('2026-12-04T23:30:00Z')).toISOString(), '2026-12-04T23:00:00.000Z')
  assert.equal(A.moisParis(new Date('2026-12-31T23:30:00Z')), '2027-01')
  // Debut du mois a Paris : hiver, ete (le 1er juillet 00 h = 30 juin 22 h UTC), et le passage a l'heure d'ete
  assert.equal(A.debutMoisParis(new Date('2026-12-04T15:30:00Z')).toISOString(), '2026-11-30T23:00:00.000Z')
  assert.equal(A.debutMoisParis(new Date('2026-07-10T08:00:00Z')).toISOString(), '2026-06-30T22:00:00.000Z')
  assert.equal(A.debutMoisParis(new Date('2027-04-15T12:00:00Z')).toISOString(), '2027-03-31T22:00:00.000Z')
  assert.equal(A.debutMoisParis(new Date('2026-12-31T23:30:00Z')).toISOString(), '2026-12-31T23:00:00.000Z')
})

bloc('messages du modele : alternance garantie, premier message du membre, nouveau message en dernier', () => {
  assert.deepEqual(A.versMessages([], 'Bonjour'), [{ role: 'user', content: 'Bonjour' }])
  const m = A.versMessages([
    { role: 'assistant', content: 'orphelin', at: '' },
    { role: 'user', content: 'a', at: '' },
    { role: 'user', content: 'b', at: '' },
    { role: 'assistant', content: 'c', at: '' },
    { role: 'human', content: 'd', at: '' },
  ], 'e')
  assert.deepEqual(m.map(x => x.role), ['user', 'assistant', 'user'])
  assert.equal(m[0].content, 'a\n\nb')
  assert.equal(m[1].content, 'c\n\nd')
  assert.equal(m[2].content, 'e')
})

bloc('proposition : champs connus, types et formats ; les bornes metier restent a Pilotage', () => {
  assert.equal(A.nettoyerProposition(null), null)
  assert.equal(A.nettoyerProposition({}), null)
  const p = A.nettoyerProposition({
    monthlyIncome: 2500, taxRate: '30', tradingDaysPerMonth: 20, inconnu: 1,
    lifeGoal: '  Vivre du trading  ', trackingSince: '2026-12',
    incomeLines: [{ label: 'Salaire', amount: 2000 }, { label: '', amount: 3 }, { label: 'Aides', amount: 'x' }, 'n'],
    expenseLines: 'non',
  })
  assert.deepEqual(p, {
    monthlyIncome: 2500, tradingDaysPerMonth: 20, lifeGoal: 'Vivre du trading', trackingSince: '2026-12',
    incomeLines: [{ label: 'Salaire', amount: 2000 }],
  })
  assert.equal(A.nettoyerProposition({ trackingSince: 'decembre' }), null)
  assert.equal(A.nettoyerProposition({ monthlyIncome: Infinity }), null)
})

bloc('outil proposer_profil : tous les champs du profil, lignes comprises', () => {
  const props = Object.keys(A.OUTIL_PROPOSER_PROFIL.input_schema.properties)
  for (const k of ['monthlyIncome', 'fixedMonthlyExpenses', 'monthlySetAside', 'taxRate', 'tradingDaysPerMonth',
    'targetMonthlyIncome', 'lifeGoal', 'trackingSince', 'incomeLines', 'expenseLines']) assert.ok(props.includes(k), k)
  assert.equal(A.OUTIL_PROPOSER_PROFIL.name, 'proposer_profil')
})

bloc('prompt : tutoiement, une question a la fois, ni conseil ni identifiant bancaire ni mot de passe, mois courant', () => {
  const p = A.promptSysteme(new Date('2026-12-04T12:00:00Z'))
  assert.match(p, /Tu tutoies/)
  assert.match(p, /UNE seule question par message/)
  assert.match(p, /Aucun conseil fiscal, financier/)
  assert.match(p, /JAMAIS d'identifiant bancaire/)
  assert.match(p, /mot de passe/)
  assert.match(p, /2026-12/)
  assert.match(p, /ni revendues ni partagées/)
  assert.doesNotMatch(p, /\u2014/)
})

bloc('route : Bearer, CORS du support, 429 lisibles, fil borne au userId et a l app, profil jamais ecrit', () => {
  const r = lire('../src/app/api/pilotage/accueil/route.ts')
  assert.match(r, /getUserId\(req\)/)
  assert.match(r, /from '@\/lib\/support-cors'/)
  assert.match(r, /export const maxDuration = 60/)
  assert.equal((r.match(/status: 429/g) ?? []).length, 2)
  assert.match(r, /supportThread\.findFirst\(\{ where: \{ id: threadId, userId, app: APP_ACCUEIL \} \}\)/)
  assert.match(r, /supportThread\.count\(\{\s*where: \{ userId, app: APP_ACCUEIL, createdAt: \{ gte: debutMoisParis\(maintenant\) \} \}/)
  assert.match(r, /aiClient\('pilotage'\)/)
  assert.match(r, /AI_MODEL\.pilotageAccueil/)
  assert.match(r, /logAiUsage\(userId, 'pilotage', model, response\.usage, null, \{ usage: 'pilotage_accueil'/)
  assert.match(r, /max_tokens: MAX_TOKENS_ACCUEIL/)
  assert.doesNotMatch(r, /stream: true|\.stream\(/)
  assert.doesNotMatch(r, /pilotageSauvegarde|financial-profile/)
})

bloc('ai.ts : modele de l accueil reglable, Haiku par defaut, poste pilotage_accueil', () => {
  const ai = lire('../src/lib/ai.ts')
  assert.match(ai, /pilotageAccueil: process\.env\.AI_MODEL_PILOTAGE_ACCUEIL \?\? 'claude-haiku-5-5'/)
  assert.match(ai, /'pilotage_accueil'/)
})

bloc('fil de l accueil : le GET du support sans app ne le rouvre pas (extension)', () => {
  const t = lire('../src/app/api/support/thread/route.ts')
  assert.match(t, /app: \{ not: 'pilotage-accueil' \}/)
})

console.log(`\n${n} blocs verts`)
