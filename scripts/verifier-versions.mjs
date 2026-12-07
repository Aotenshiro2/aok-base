// Verification HORS LIGNE (07/12/2026) des versions d'une note (« erreurs
// passees ») : la logique pure (src/lib/note-versions-pur.ts), le jour de la
// note et « apres sa journee » a l'heure de Paris (minuit, changements
// d'heure), l'empreinte, la fenetre de 10 minutes, les ecritures techniques
// ignorees, les chemins d'ecriture couverts, la migration (fermee, additive)
// et le lien discret sur la note. Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import './resoudre-ts.mjs'

const V = await import('../src/lib/note-versions-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const D = s => new Date(s)

const note = (over = {}) => ({
  title: 'NQ 05/12', content: '', trades: [{ id: 't1', startedAt: 1 }],
  messages: [
    { extensionMessageId: 'm1', type: 'text', content: '<p>Entrée sur le FVG</p>', order: 0, tradeRef: 't1' },
    { extensionMessageId: 'm2', type: 'image', content: 'https://x/a.png', order: 1, tradeRef: 't1' },
  ],
  annotations: [{ id: 'a1', grade: 'B', phrase: 'Bonne lecture, sortie trop tôt', causeCategory: null, tradeRef: 't1', messageRef: null }],
  ...over,
})

bloc('jour de la note : date de capture, sinon premiere entree, heure de Paris', () => {
  assert.equal(V.jourDeLaNote({ createdAt: D('2026-12-05T10:00:00Z'), firstSyncAt: D('2026-12-07T10:00:00Z') }), '2026-12-05')
  assert.equal(V.jourDeLaNote({ createdAt: null, firstSyncAt: D('2026-12-07T10:00:00Z') }), '2026-12-07')
  // 23h30 UTC le 06/12 = 00h30 a Paris le 07/12
  assert.equal(V.jourDeLaNote({ createdAt: D('2026-12-06T23:30:00Z'), firstSyncAt: null }), '2026-12-07')
  assert.equal(V.jourDeLaNote({ createdAt: null, firstSyncAt: null }), null)
})

bloc('apres sa journee : minuit de Paris, en hiver', () => {
  assert.equal(V.apresSaJournee('2026-12-06', D('2026-12-06T10:00:00Z')), false)
  assert.equal(V.apresSaJournee('2026-12-06', D('2026-12-06T22:59:59Z')), false) // 23h59 Paris
  assert.equal(V.apresSaJournee('2026-12-06', D('2026-12-06T23:00:00Z')), true) // 00h00 Paris le 07
  assert.equal(V.apresSaJournee('2026-12-06', D('2026-12-05T12:00:00Z')), false) // horloge en retard
  assert.equal(V.apresSaJournee(null, D('2026-12-08T12:00:00Z')), false)
})

bloc('apres sa journee : changements d\'heure (mars et octobre)', () => {
  // Passage a l'heure d'ete le 29/03/2026 a 01h00 UTC : le 28 est encore en UTC+1.
  assert.equal(V.apresSaJournee('2026-03-28', D('2026-03-28T22:59:00Z')), false)
  assert.equal(V.apresSaJournee('2026-03-28', D('2026-03-28T23:00:00Z')), true)
  // Le 29 (UTC+2 apres 01h00 UTC) : minuit de Paris = 22h00 UTC.
  assert.equal(V.apresSaJournee('2026-03-29', D('2026-03-29T21:59:00Z')), false)
  assert.equal(V.apresSaJournee('2026-03-29', D('2026-03-29T22:00:00Z')), true)
  // Retour a l'heure d'hiver le 25/10/2026 : le 24 est en UTC+2, le 25 finit en UTC+1.
  assert.equal(V.apresSaJournee('2026-10-24', D('2026-10-24T21:59:00Z')), false)
  assert.equal(V.apresSaJournee('2026-10-24', D('2026-10-24T22:00:00Z')), true)
  assert.equal(V.apresSaJournee('2026-10-25', D('2026-10-25T22:59:00Z')), false)
  assert.equal(V.apresSaJournee('2026-10-25', D('2026-10-25T23:00:00Z')), true)
})

bloc('instantane et empreinte : le contenu seul, dans un ordre stable', () => {
  const a = V.instantane(note())
  assert.equal(a.titre, 'NQ 05/12')
  assert.equal(a.messages.length, 2)
  assert.equal(a.contenu, null, 'le HTML d\'origine n\'est garde que pour une note sans bloc')
  assert.equal(V.instantane(note({ messages: [], content: '<p>vieux</p>' })).contenu, '<p>vieux</p>')
  // Ordre de lecture des blocs et des jugements indifferent, cles d'objet aussi.
  const b = V.instantane(note({
    messages: [...note().messages].reverse(),
    annotations: [...note().annotations, { id: 'a0', grade: 'A', phrase: 'x', causeCategory: null, tradeRef: null, messageRef: null }].reverse(),
  }))
  const b2 = V.instantane(note({ annotations: [{ id: 'a0', grade: 'A', phrase: 'x', causeCategory: null, tradeRef: null, messageRef: null }, ...note().annotations] }))
  assert.equal(V.empreinte(b), V.empreinte(b2))
  assert.equal(V.empreinte(V.instantane(note({ trades: [{ startedAt: 1, id: 't1' }] }))), V.empreinte(a), 'cles des trades dans un autre ordre')
  // Un vrai changement change l'empreinte.
  const c = V.instantane(note({ messages: [{ ...note().messages[0], content: '<p>Entrée sur le FVG, en retard</p>' }, note().messages[1]] }))
  assert.notEqual(V.empreinte(c), V.empreinte(a))
  assert.notEqual(V.empreinte(V.instantane(note({ title: 'autre' }))), V.empreinte(a))
  assert.match(V.empreinte(a), /^[0-9a-f]{64}$/)
  // Les champs techniques ne sont pas dans la copie.
  assert.equal(V.empreinte(V.instantane({ ...note(), lastSyncAt: new Date(), folderId: 'f' })), V.empreinte(a))
})

bloc('decider : version du jour, puis historique dedoublonne', () => {
  const jourNote = '2026-12-05'
  const t0 = D('2026-12-07T09:00:00Z')
  assert.deepEqual(V.decider({ jourNote, maintenant: D('2026-12-05T15:00:00Z'), entrees: [], empreinteActuelle: 'e0' }), { action: 'rien' }, 'le jour meme : rien')
  assert.deepEqual(V.decider({ jourNote, maintenant: t0, entrees: [], empreinteActuelle: 'e0' }), { action: 'jour' })
  const jour = { id: 'j', sorte: 'jour', empreinte: 'e0', createdAt: t0 }
  assert.deepEqual(V.decider({ jourNote, maintenant: D('2026-12-07T09:01:00Z'), entrees: [jour], empreinteActuelle: 'e0' }), { action: 'rien' }, 'rien de change : rien')
  assert.deepEqual(V.decider({ jourNote, maintenant: D('2026-12-07T09:01:00Z'), entrees: [jour], empreinteActuelle: 'e1' }), { action: 'ajouter' }, 'la version du jour n\'est jamais remplacee')
  const m1 = { id: 'm1', sorte: 'modif', empreinte: 'e1', createdAt: D('2026-12-07T09:01:00Z') }
  assert.deepEqual(V.decider({ jourNote, maintenant: D('2026-12-07T09:05:00Z'), entrees: [jour, m1], empreinteActuelle: 'e1' }), { action: 'rien' })
  assert.deepEqual(V.decider({ jourNote, maintenant: D('2026-12-07T09:05:00Z'), entrees: [jour, m1], empreinteActuelle: 'e2' }), { action: 'remplacer', id: 'm1' }, 'dans les 10 minutes : remplace')
  assert.deepEqual(V.decider({ jourNote, maintenant: D('2026-12-07T09:10:59Z'), entrees: [jour, m1], empreinteActuelle: 'e2' }), { action: 'remplacer', id: 'm1' })
  assert.deepEqual(V.decider({ jourNote, maintenant: D('2026-12-07T09:11:00Z'), entrees: [jour, m1], empreinteActuelle: 'e2' }), { action: 'ajouter' }, 'a 10 minutes pile : nouvelle entree')
  assert.deepEqual(V.decider({ jourNote, maintenant: D('2026-12-07T09:05:00Z'), entrees: [jour, m1], empreinteActuelle: 'e0' }), { action: 'retirer', id: 'm1' }, 'revenue a l\'etat d\'avant : l\'entree part')
  assert.equal(V.FENETRE_MS, 600000)
})

bloc('ecritures techniques ignorees', () => {
  assert.equal(V.patchJugementChangeContenu({ reviewed: true }), false, 'relecture marquee seule')
  assert.equal(V.patchJugementChangeContenu({ grade: 'A' }), true)
  assert.equal(V.patchJugementChangeContenu({ phrase: 'nouvelle phrase' }), true)
  assert.equal(V.patchJugementChangeContenu({ phrase: '   ' }), false)
  assert.equal(V.patchJugementChangeContenu({ causeCategory: null }), true)
  const fichiers = p => {
    const st = statSync(new URL('../' + p, import.meta.url))
    if (!st.isDirectory()) return [p]
    return readdirSync(new URL('../' + p, import.meta.url)).flatMap(f => fichiers(`${p}/${f}`))
  }
  for (const p of V.ECRITURES_TECHNIQUES) {
    const liste = fichiers(p)
    assert.ok(liste.length > 0, p)
    for (const f of liste) assert.ok(!lire(f).includes('capturerAvantEcriture'), `pas de version sur ${f}`)
  }
  const sync = lire('src/app/api/notes/route.ts')
  assert.ok(sync.indexOf('capturerAvantEcriture(userId, existing.id)') < sync.indexOf('note = await prisma.note.update('), 'capture avant l\'ecriture du Carnet')
  assert.ok(sync.indexOf('ecrireRangements(') > sync.indexOf('capturerAvantEcriture('), 'le rangement passe apres, sans capture a lui')
})

bloc('chemins d\'ecriture couverts', () => {
  const attendus = {
    'src/app/api/notes/route.ts': 1,
    'src/app/api/notes/[id]/messages/route.ts': 1,
    'src/app/api/annotations/route.ts': 3,
    'src/lib/backtest-serveur.ts': 5,
    'src/lib/rejeu-serveur.ts': 6,
    'src/lib/devoir-serveur.ts': 4,
    'src/lib/etude-prix-serveur.ts': 3,
  }
  for (const [f, nb] of Object.entries(attendus)) {
    const s = lire(f)
    const appels = s.split('await capturerAvantEcriture(').length - 1
    assert.equal(appels, nb, `${f} : ${appels} appels`)
  }
})

bloc('la capture ne fait jamais echouer la note', () => {
  const s = lire('src/lib/note-versions-serveur.ts')
  assert.ok(s.includes("to_regclass('public.\"NoteVersion\"')"), 'presence testee par to_regclass')
  assert.ok(s.includes('let presente = false'), 'presence gardee en cache')
  const corps = s.slice(s.indexOf('export async function capturerAvantEcriture'), s.indexOf('export interface VersionsDeLaNote'))
  assert.ok(corps.includes('try {') && corps.includes('} catch (err) {') && corps.includes('console.error'), 'try/catch et journal')
  assert.ok(!/\bthrow\b/.test(corps), 'ne leve jamais')
  assert.ok(corps.includes('on conflict do nothing'), 'deux ecritures simultanees : une seule version du jour')
  assert.ok(/"userId" = \$\{userId\}/.test(s), 'borne au membre')
  const route = lire('src/app/api/notes/[id]/versions/route.ts')
  assert.ok(route.includes('getUserId') && route.includes('lireVersions(userId, id)') && route.includes('status: 401'))
  assert.ok(!/export async function (POST|PATCH|PUT|DELETE)/.test(route), 'lecture seule')
})

bloc('resume des changements et historique', () => {
  const a = V.instantane(note())
  const b = V.instantane(note({
    title: 'NQ 05/12, revu',
    messages: [{ ...note().messages[0], content: '<p>Entrée en retard sur le FVG</p>' }, note().messages[1], { extensionMessageId: 'm3', type: 'image', content: 'https://x/b.png', order: 2, tradeRef: null }],
    annotations: [{ ...note().annotations[0], grade: 'C', phrase: 'FOMO' }],
  }))
  const c = V.comparer(a, b)
  assert.deepEqual(c.resume, ['Titre modifié', '1 bloc modifié', '1 capture ajoutée', 'Jugement A/B/C modifié'])
  assert.ok(c.avant.includes('Entrée sur le FVG'))
  assert.ok(c.avant.includes('Jugement B : Bonne lecture, sortie trop tôt'))
  assert.deepEqual(V.comparer(a, V.instantane(note({ trades: [] }))).resume, ['Trades modifiés'])
  assert.deepEqual(V.comparer(a, V.instantane(note({ messages: [note().messages[1], note().messages[0]].map((m, i) => ({ ...m, order: i })) }))).resume, ['Blocs réordonnés'])
  const h = V.historique([{ contenu: a, date: '2026-12-07T09:00:00Z' }, { contenu: a, date: '2026-12-07T09:30:00Z' }], { contenu: b, date: '2026-12-07T13:05:00Z' })
  assert.equal(h.length, 1, 'les etats egaux ne font pas de ligne')
  assert.match(h[0].date, /7 déc\. 2026.*14:05/, 'heure de Paris')
  assert.equal(V.texteBrut('<p>a&nbsp;<b>b</b></p>'), 'a b')
})

bloc('migration fermee et additive', () => {
  const sql = lire('prisma/migrations-manual/20261207180000_note_version.sql')
  const code = sql.split('\n').filter(l => !l.trim().startsWith('--')).join('\n')
  assert.ok(code.includes('CREATE TABLE IF NOT EXISTS "NoteVersion"'))
  assert.ok(/CREATE UNIQUE INDEX IF NOT EXISTS "NoteVersion_noteId_jour_key"\s+ON "NoteVersion"\("noteId"\) WHERE "sorte" = 'jour'/.test(code), 'une seule version du jour par note')
  assert.ok(code.includes('REFERENCES "Note"("id") ON DELETE CASCADE'))
  assert.ok(code.includes('ALTER TABLE "NoteVersion" ENABLE ROW LEVEL SECURITY'))
  assert.ok(code.includes('REVOKE ALL ON TABLE "NoteVersion" FROM anon, authenticated'))
  assert.ok(!/CREATE POLICY/i.test(code), 'aucune policy')
  assert.ok(code.includes("NOTIFY pgrst, 'reload schema'"))
  assert.ok(!/\b(DROP|TRUNCATE|DELETE\s+FROM|UPDATE\s+"|RENAME|ALTER\s+COLUMN)/i.test(code), 'additive')
  assert.ok(!/ALTER TABLE "(Note|Message|Annotation)"\s/.test(code), 'aucune table existante touchee')
  assert.ok(!lire('prisma/schema.prisma').includes('NoteVersion'), 'hors du schema Prisma : lecture de Note intacte sans la table')
})

bloc('lien discret sur la note, textes propres', () => {
  assert.ok(lire('src/components/NoteReader.tsx').includes('<VersionDuJour noteId={note.id} />'))
  const ui = lire('src/components/VersionDuJour.tsx')
  assert.ok(ui.includes('Voir la version du jour'))
  assert.ok(ui.includes('if (!v?.jour || !v.aChange) return null'), 'rien tant que la note n\'a pas change')
  assert.ok(!ui.includes('dangerouslySetInnerHTML'), 'la copie est rendue en texte')
  for (const f of ['src/components/VersionDuJour.tsx', 'src/lib/note-versions-pur.ts', 'src/lib/note-versions-serveur.ts', 'prisma/migrations-manual/20261207180000_note_version.sql']) {
    assert.ok(!lire(f).includes('—'), `pas de tiret cadratin dans ${f}`)
  }
})

console.log(`\n${n} blocs ok`)
