// Le RENVOI du bot support vers l'agent du Live Club (carte bot.support_vers_agent,
// Brice, 06/12) : il ne s'allume qu'avec AGENT_ELEVES_ACTIF=1, le meme
// interrupteur que l'agent. Aucune base, aucun reseau.
// node scripts/verifier-support-vers-agent.mjs
import assert from 'node:assert/strict'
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

const { consigneRenvoiAgent, requeteSupport, systemeSupport } = await import('../src/lib/support-prompt.ts')
const { lienBotAccueil } = await import('../src/lib/liveclub/config.ts')

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const MSG = [{ role: 'user', content: 'je veux faire verifier mes backtests' }]

bloc('eteint (defaut, 0, vide) : la requete est exactement celle d avant', () => {
  for (const env of [{}, { AGENT_ELEVES_ACTIF: '0' }, { AGENT_ELEVES_ACTIF: '' }, { AGENT_ELEVES_ACTIF: 'true' }]) {
    assert.equal(consigneRenvoiAgent(env), null)
    const r = requeteSupport('m', 'site', MSG, null, env)
    assert.equal(r.system.length, 1)
    assert.equal(r.system[0].text, systemeSupport('site'))
  }
  const avecNote = requeteSupport('m', 'site', MSG, 'NOTE', {})
  assert.deepEqual(avecNote.system.map(s => s.text), [systemeSupport('site'), 'NOTE'])
})

bloc('allume : un bloc apres le prompt en cache, avant la note, avec le lien du bot', () => {
  const env = { AGENT_ELEVES_ACTIF: '1' }
  const r = requeteSupport('m', 'journal', MSG, 'NOTE', env)
  assert.equal(r.system.length, 3)
  assert.ok(r.system[0].cache_control, 'le prompt commun reste en cache')
  assert.ok(!r.system[1].cache_control)
  assert.equal(r.system[2].text, 'NOTE')
  const t = r.system[1].text
  assert.ok(t.includes(lienBotAccueil()), 'le lien du bot du Live Club')
  assert.match(t, /trades/); assert.match(t, /ratios/); assert.match(t, /backtests/)
  assert.match(t, /aucun conseil personnalisé/)
  assert.match(t, /demande-le-lui d'abord/)
  assert.ok(!/—/.test(t), 'aucun tiret cadratin')
  assert.ok(!/\d+ ?€|gratuit|garanti/i.test(t), 'aucun prix ni promesse')
})

console.log(`\n${n} blocs ok`)
