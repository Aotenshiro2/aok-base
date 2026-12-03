// (03/12) Le bot support du site sait que l'equipe a ete prevenue :
// etatEquipePrevenue (support-pont-pur.ts) et noteEquipeSupport,
// requeteSupport (support-prompt.ts). Aucune base, aucun reseau, aucun modele.
// Lancement (Node 22, depuis apps/journal-d-etude) : node scripts/verifier-equipe-prevenue.mjs

import assert from 'node:assert/strict'
import './resoudre-ts.mjs'

const P = await import('../src/lib/liveclub/support-pont-pur.ts')
const S = await import('../src/lib/support-prompt.ts')

function ligne(at) { return P.ligneEquipePrevenue(at) }
function user(content, at) { return { role: 'user', content, at } }
function ia(content, at) { return { role: 'assistant', content, at } }

// 1. Fil sans ligne : rien a dire, la requete n'a qu'un bloc systeme.
{
  const fil = [user('Bonjour', '2026-12-02T10:25:00.000Z'), ia("Je n'ai pas l'info.", '2026-12-02T10:25:05.000Z')]
  const e = P.etatEquipePrevenue(fil)
  assert.deepEqual(e, { prevenue: false })
  assert.equal(S.noteEquipeSupport(e), null)
  assert.equal(S.requeteSupport('m', 'site', [], S.noteEquipeSupport(e)).system.length, 1)
  assert.deepEqual(P.etatEquipePrevenue(null), { prevenue: false })
  assert.deepEqual(P.etatEquipePrevenue('x'), { prevenue: false })
  // Une ligne systeme d'un autre type n'est pas une alerte.
  assert.deepEqual(P.etatEquipePrevenue([{ role: 'system', content: `${P.PREFIXE_SYSTEME}${P.LIGNE_MAIN_RENDUE}`, at: '2026-12-02T10:00:00.000Z' }]), { prevenue: false })
  // Un visiteur qui recopie la ligne en role user ne declenche rien.
  assert.deepEqual(P.etatEquipePrevenue([user(`${P.PREFIXE_SYSTEME}${P.LIGNE_EQUIPE_PREVENUE}`, '2026-12-02T10:00:00.000Z')]), { prevenue: false })
  console.log('ok 1 fil sans ligne')
}

// 2. Fil avec une ligne : prevenue, heure de Paris, pas de reponse.
{
  const fil = [user('Question', '2026-12-02T10:25:00.000Z'), ia('Bouton', '2026-12-02T10:25:05.000Z'), ligne('2026-12-02T10:30:51.141Z')]
  const e = P.etatEquipePrevenue(fil)
  assert.deepEqual(e, { prevenue: true, at: '2026-12-02T10:30:51.141Z', reponduDepuis: false })
  const note = S.noteEquipeSupport(e)
  assert.match(note, /déjà été prévenue/)
  assert.match(note, /le 02\/12 à 11 h 30/)
  assert.match(note, /inutile de recliquer/)
  assert.match(note, /Ne promets aucun délai/)
  assert.ok(!note.includes('—'), 'pas de tiret cadratin')
  const req = S.requeteSupport('m', 'site', [], note)
  assert.equal(req.system.length, 2)
  assert.equal(req.system[1].text, note)
  assert.ok(req.system[0].cache_control, 'le bloc fixe garde son cache')
  assert.ok(!req.system[1].cache_control)
  // Les lignes systeme ne passent toujours pas brutes au modele.
  const msgs = S.versMessagesSupport(fil, 'Tu as transmis ?')
  assert.ok(!JSON.stringify(msgs).includes(P.LIGNE_EQUIPE_PREVENUE))
  console.log('ok 2 fil avec une ligne')
}

// 3. Fil avec deux lignes (le doublon du 02/12) : la derniere fait foi.
{
  const fil = [user('Question', '2026-12-02T10:25:00.000Z'), ligne('2026-12-02T10:30:51.141Z'), ligne('2026-12-02T10:30:51.654Z')]
  const e = P.etatEquipePrevenue(fil)
  assert.deepEqual(e, { prevenue: true, at: '2026-12-02T10:30:51.654Z', reponduDepuis: false })
  assert.match(S.noteEquipeSupport(e), /inutile de recliquer/)
  console.log('ok 3 fil avec deux lignes')
}

// 4. Ligne suivie d'une reponse humaine : prevenue, repondu depuis.
{
  const fil = [user('Question', '2026-12-02T10:25:00.000Z'), ligne('2026-12-02T10:30:51.141Z'), { role: 'human', content: 'Salut, on regarde.', at: '2026-12-02T10:40:00.000Z' }]
  const e = P.etatEquipePrevenue(fil)
  assert.deepEqual(e, { prevenue: true, at: '2026-12-02T10:30:51.141Z', reponduDepuis: true })
  const note = S.noteEquipeSupport(e)
  assert.match(note, /a répondu depuis/)
  assert.ok(!note.includes('inutile de recliquer'))
  // Reponse humaine AVANT une nouvelle alerte : la nouvelle alerte attend.
  const fil2 = [...fil, ligne('2026-12-02T11:00:00.000Z')]
  assert.deepEqual(P.etatEquipePrevenue(fil2), { prevenue: true, at: '2026-12-02T11:00:00.000Z', reponduDepuis: false })
  console.log('ok 4 ligne suivie d une reponse humaine')
}

// 5. Ligne sans date lisible : prevenue, sans heure.
{
  const e = P.etatEquipePrevenue([{ role: 'system', content: `${P.PREFIXE_SYSTEME}${P.LIGNE_EQUIPE_PREVENUE}` }])
  assert.deepEqual(e, { prevenue: true, at: null, reponduDepuis: false })
  const note = S.noteEquipeSupport(e)
  assert.ok(!note.includes('heure de Paris'))
  console.log('ok 5 ligne sans date')
}

// 6. La regle du prompt.
assert.match(S.SYSTEM_PROMPT_SUPPORT, /Si une information du serveur dit que l'équipe a déjà été prévenue/)
console.log('ok 6 regle du prompt')

console.log('verifier-equipe-prevenue : tout est vert')
