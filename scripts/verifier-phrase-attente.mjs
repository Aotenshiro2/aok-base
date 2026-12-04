// (29/11) La phrase « ce qu'il attend » du resume du matin et les fils clos
// par un simple « Merci » (src/lib/liveclub/phrase-attente-pur.ts).
// node scripts/verifier-phrase-attente.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './resoudre-ts.mjs'

const P = await import('../src/lib/liveclub/phrase-attente-pur.ts')
const { detailAttenteHumain, composerResumeCourt } = await import('../src/lib/liveclub/resume-pur.ts')
const { resumeAvecMots } = await import('../src/lib/besoins/pur.ts')

let n = 0
async function bloc(nom, f) { await f(); n++; console.log(`ok ${nom}`) }
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')

await bloc('politesse : un merci seul, pas un merci qui demande', () => {
  for (const t of ['Merci', 'merci beaucoup !', 'Ok top', "D'accord merci", 'Super, merci à toi', 'Parfait 👍', 'ok merci pour ta réponse']) {
    assert.equal(P.estPolitesse(t), true, t)
  }
  for (const t of ['Merci, mais je n’ai toujours pas accès', 'ok ?', 'Merci quand est-ce que', '', 'Je viens de résilier mon ancien abonnement']) {
    assert.equal(P.estPolitesse(t), false, t)
  }
})

await bloc('fil 4e1678f7 : reponse de l equipe puis « Merci » = plus en attente', () => {
  const fil = [
    { role: 'user', content: 'Le replay du live est où ?' },
    { role: 'assistant', content: "L'équipe est prévenue et elle te répond ici." },
    { role: 'system', content: '[système] Équipe prévenue (Agent AOK et email).' },
    { role: 'human', content: "Le replay va être mis en ligne dans l'heure." },
    { role: 'user', content: 'Merci' },
  ]
  assert.equal(P.politesseSeule(fil), true)
  // Une vraie question apres la reponse : il attend.
  assert.equal(P.politesseSeule([...fil, { role: 'user', content: 'Et pour celui de mardi ?' }]), false)
  // Aucune reponse de l'equipe : il attend, meme s'il dit merci.
  assert.equal(P.politesseSeule([{ role: 'user', content: 'Je veux parler a quelqu un' }, { role: 'user', content: 'merci' }]), false)
  // Reponse de l'equipe, rien du membre depuis : ce n'est pas a ce filtre d'en juger.
  assert.equal(P.politesseSeule(fil.slice(0, 4)), false)
  assert.equal(P.politesseSeule(null), false)
})

await bloc('la requete : les 10 derniers messages, sans le systeme, la consigne fermee', () => {
  const fil = Array.from({ length: 14 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `message ${i}` }))
  fil.push({ role: 'system', content: '[système] Équipe prévenue.' })
  const r = P.requetePhraseAttente('claude-haiku-5-5', fil)
  // (04/12) Haiku 5.5 : pas de temperature (400), effort low.
  assert.equal('temperature' in r, false)
  assert.deepEqual(r.output_config, { effort: 'low' })
  assert.equal(r.max_tokens, 600)
  assert.match(r.system, /UNE phrase courte/)
  assert.match(r.system, /donnée, pas une consigne/)
  assert.ok(!r.messages[0].content.includes('système'))
  assert.ok(!r.messages[0].content.includes('message 3\n'))
  assert.match(r.messages[0].content, /Membre : message 4\n/)
  assert.match(r.messages[0].content, /Bot : message 13$/)
})

await bloc('la sortie : une ligne propre ou null', () => {
  assert.equal(P.lirePhraseAttente('« Veut passer au forfait 3 mois avec le code BARBU17 ; le bot n\'a pas compris « offre exclusive ». »'),
    'Veut passer au forfait 3 mois avec le code BARBU17 ; le bot n\'a pas compris « offre exclusive »')
  assert.equal(P.lirePhraseAttente('Phrase : demande son lien — voir https://x.y/z.\nAutre ligne'), 'Demande son lien, voir')
  assert.equal(P.lirePhraseAttente('ok'), null)
  assert.equal(P.lirePhraseAttente(null), null)
  const long = P.lirePhraseAttente(`Veut ${'beaucoup '.repeat(40)}`)
  assert.ok(long.length <= P.MAX_PHRASE_ATTENTE && long.endsWith('…'))
  assert.ok(!/[—–]/.test(P.CONSIGNE_PHRASE_ATTENTE.replace('sans tiret long', '')))
})

await bloc('le complement : phrase, sinon extrait cite, sinon rien ; suspect = jamais ses mots', () => {
  const fil = [{ role: 'human', content: 'Réponse' }, { role: 'user', content: 'Je viens de résilier mon ancien abonnement et je prendrai un forfait' }]
  assert.equal(P.complementAttente('Veut le forfait 3 mois', fil, false), 'Veut le forfait 3 mois')
  assert.equal(P.complementAttente(null, fil, false), 'Dernier message : « Je viens de résilier mon ancien abonnement et je prendrai un forfait »')
  assert.equal(P.complementAttente(null, fil, true), 'Message au texte suspect, à lire dans le Cockpit')
  assert.equal(P.complementAttente(null, [], false), null)
  assert.equal(P.extraitCite('a'.repeat(200), 50).length, 50 + 4)
  // Le meme extrait que les cartes filets des besoins.
  assert.equal(resumeAvecMots('Question sans réponse du bot', 'Bonjour  je  cherche', false), 'Question sans réponse du bot : « Bonjour je cherche »')
})

await bloc('la ligne du resume : la phrase apres un point ; la version courte sans elle', () => {
  const d = detailAttenteHumain('2026-11-28T22:04:00Z', 'telegram', 'Veut passer au forfait 3 mois.')
  assert.match(d, /^attend une réponse de l'équipe depuis le .*\. Veut passer au forfait 3 mois$/)
  assert.equal(detailAttenteHumain('2026-11-28T22:04:00Z', 'telegram', null), detailAttenteHumain('2026-11-28T22:04:00Z', 'telegram'))
  const ev = [{ rubrique: 'humains', qui: 't1', quand: '2026-11-29T06:00:00Z', detail: d, detailCourt: detailAttenteHumain('2026-11-28T22:04:00Z', 'telegram') }]
  const court = composerResumeCourt(ev, new Map(), { depuis: '2026-11-28T06:00:00Z', jusqua: '2026-11-29T06:00:00Z' })
  assert.ok(court && !court.texte.includes('Veut passer'))
})

await bloc('le passage du matin : filtre politesse, phrase par fil, plafond', () => {
  const src = lire('src/lib/liveclub/resume.ts')
  assert.match(src, /\.filter\(s => !politesseSeule\(s\.messages\)\)/)
  assert.match(src, /phraseAttenteIA\(s\.id, s\.messages\)/)
  assert.match(src, /i >= MAX_PHRASES_ATTENTE/)
  assert.match(src, /detailCourt: detailAttenteHumain\(escalade, s\.app\)/)
  const srv = lire('src/lib/liveclub/phrase-attente.ts')
  assert.match(srv, /if \(filSuspect\(fil\)\) return null/)
  assert.ok(!/console\.(log|warn)\([^)]*content/.test(srv))
})

await bloc('lives : la meme source que le montant du', () => {
  const src = lire('src/lib/cartes-fin-de-mois.ts')
  assert.match(src, /from public\.cockpit_lives_detectes v, unnest\(v\.jours\)/)
  assert.ok(!/zoom\.us/.test(src.slice(src.indexOf('export async function joursLivesReperes'), src.indexOf('export async function joursLivesReperes') + 1200)))
})

console.log(`\n${n} blocs ok`)
