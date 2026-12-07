// Verification HORS LIGNE (07/12/2026, lot A) de l'annotation des captures :
// la logique pure (src/lib/annotation-pur.ts) : validation des formes, bornes
// 0 a 1, taille maximale, adresse de la capture ; puis la migration (fermee,
// additive), la route (bornee a la session) et le Carnet laisse de cote.
// Aucune base touchee.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import './resoudre-ts.mjs'

const A = await import('../src/lib/annotation-pur.ts')
let n = 0
const bloc = (nom, f) => { f(); n++; console.log('ok ', nom) }
const lire = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

bloc('bornes : tout nombre ramene dans [0, 1], arrondi a 4 decimales', () => {
  assert.equal(A.borne(0.5), 0.5)
  assert.equal(A.borne(-3), 0)
  assert.equal(A.borne(7), 1)
  assert.equal(A.borne(0.123456), 0.1235)
  assert.equal(A.borne(NaN), null)
  assert.equal(A.borne(Infinity), null)
  assert.equal(A.borne('0.5'), null)
  assert.equal(A.borne(null), null)
})

bloc('formes : les cinq outils passent, nettoyes', () => {
  assert.deepEqual(A.validerForme({ t: 'fleche', c: 'rouge', e: 2, a: [0.1, 0.2], b: [1.5, -1] }),
    { t: 'fleche', c: 'rouge', e: 2, a: [0.1, 0.2], b: [1, 0] })
  assert.deepEqual(A.validerForme({ t: 'rect', c: 'vert', e: 1, a: [0.1, 0.1], b: [0.4, 0.3] }),
    { t: 'rect', c: 'vert', e: 1, a: [0.1, 0.1], b: [0.4, 0.3] })
  assert.deepEqual(A.validerForme({ t: 'niveau', c: 'jaune', e: 1, y: 0.42 }), { t: 'niveau', c: 'jaune', e: 1, y: 0.42 })
  assert.deepEqual(A.validerForme({ t: 'texte', c: 'bleu', e: 1, a: [0.5, 0.5], s: '  FVG 4h  ' }),
    { t: 'texte', c: 'bleu', e: 1, a: [0.5, 0.5], s: 'FVG 4h' })
  const t = A.validerForme({ t: 'trait', c: 'rouge', e: 1, p: [0, 0, 0.5, 0.5, 1, 1] })
  assert.deepEqual(t, { t: 'trait', c: 'rouge', e: 1, p: [0, 0, 0.5, 0.5, 1, 1] })
  assert.deepEqual(A.OUTILS, ['trait', 'fleche', 'rect', 'niveau', 'texte'])
})

bloc('formes : refus des formes illisibles ou vides', () => {
  assert.equal(A.validerForme(null), null)
  assert.equal(A.validerForme([]), null)
  assert.equal(A.validerForme({ t: 'cercle', c: 'rouge', e: 1 }), null)
  assert.equal(A.validerForme({ t: 'niveau', c: 'violet', e: 1, y: 0.5 }), null, 'couleur hors palette')
  assert.equal(A.validerForme({ t: 'niveau', c: 'toString', e: 1, y: 0.5 }), null, 'pas de cle heritee')
  assert.equal(A.validerForme({ t: 'niveau', c: 'rouge', e: 1, y: 'haut' }), null)
  assert.equal(A.validerForme({ t: 'fleche', c: 'rouge', e: 1, a: [0.2, 0.2], b: [0.2, 0.2] }), null, 'fleche sans longueur')
  assert.equal(A.validerForme({ t: 'rect', c: 'rouge', e: 1, a: [0.2], b: [0.3, 0.3] }), null)
  assert.equal(A.validerForme({ t: 'texte', c: 'rouge', e: 1, a: [0.2, 0.2], s: '   ' }), null)
  assert.equal(A.validerForme({ t: 'trait', c: 'rouge', e: 1, p: [0.1, 0.1] }), null, 'un seul point')
  assert.equal(A.validerForme({ t: 'trait', c: 'rouge', e: 1, p: [0.1, 0.1, 'x', 0.2] }), null)
})

bloc('epaisseur : 1 ou 2, tout le reste vaut 1', () => {
  assert.equal(A.validerForme({ t: 'niveau', c: 'rouge', e: 9, y: 0.5 }).e, 1)
  assert.equal(A.validerForme({ t: 'niveau', c: 'rouge', y: 0.5 }).e, 1)
  assert.equal(A.validerForme({ t: 'niveau', c: 'rouge', e: 2, y: 0.5 }).e, 2)
})

bloc('texte : court, sans caracteres de controle', () => {
  const long = 'x'.repeat(500)
  assert.equal(A.validerForme({ t: 'texte', c: 'rouge', e: 1, a: [0, 0], s: long }).s.length, A.TEXTE_MAX)
  assert.equal(A.validerForme({ t: 'texte', c: 'rouge', e: 1, a: [0, 0], s: 'a\nb\u0000c' }).s, 'a b c')
})

bloc('trait : allege (points trop proches retires, le dernier garde) et plafonne', () => {
  assert.deepEqual(A.alleger([0, 0, 0.0001, 0.0001, 0.0002, 0.0002, 0.5, 0.5]), [0, 0, 0.5, 0.5])
  assert.deepEqual(A.alleger([0, 0, 0.0001, 0.0001]), [0, 0, 0.0001, 0.0001], 'le dernier point reste')
  const p = []
  for (let i = 0; i < 1000; i++) p.push(i / 1000, (i % 2) / 2)
  const t = A.validerForme({ t: 'trait', c: 'rouge', e: 1, p })
  assert.ok(t.p.length <= A.POINTS_MAX && t.p.length % 2 === 0)
  assert.equal(A.validerForme({ t: 'trait', c: 'rouge', e: 1, p: new Array(A.POINTS_MAX * 4 + 2).fill(0.5) }), null, 'trait demesure refuse')
})

bloc('calque : nettoye forme par forme, plafonds de formes et d\'octets', () => {
  const r = A.validerCalque({ formes: [{ t: 'niveau', c: 'rouge', e: 1, y: 0.3 }, { t: 'n importe quoi' }, 42] })
  assert.equal(r.ok, true)
  assert.deepEqual(r.calque, { v: 1, formes: [{ t: 'niveau', c: 'rouge', e: 1, y: 0.3 }] })
  assert.equal(A.validerCalque(null).ok, false)
  assert.equal(A.validerCalque({ formes: 'x' }).ok, false)
  assert.equal(A.validerCalque([]).ok, false)
  assert.deepEqual(A.validerCalque({ formes: [] }), { ok: true, calque: { v: 1, formes: [] } })
  const trop = Array.from({ length: A.FORMES_MAX + 1 }, () => ({ t: 'niveau', c: 'rouge', e: 1, y: 0.5 }))
  assert.equal(A.validerCalque({ formes: trop }).ok, false)
  // 200 traits de 300 points : bien plus de 64 Ko
  const lourd = Array.from({ length: A.FORMES_MAX }, (_, k) => ({
    t: 'trait', c: 'rouge', e: 1, p: Array.from({ length: A.POINTS_MAX }, (_, i) => ((i * 7 + k) % 997) / 997),
  }))
  const r2 = A.validerCalque({ formes: lourd })
  assert.equal(r2.ok, false)
  assert.match(r2.erreur, /lourd/)
  const ok = A.validerCalque({ formes: lourd.slice(0, 5) })
  assert.equal(ok.ok, true)
  assert.ok(A.tailleOctets(ok.calque) <= A.OCTETS_MAX)
})

bloc('calque lu en base : abime = vide, jamais d\'erreur', () => {
  assert.deepEqual(A.calqueLu('pas un calque'), A.CALQUE_VIDE)
  assert.deepEqual(A.calqueLu({ v: 1, formes: [{ t: 'niveau', c: 'bleu', e: 1, y: 2 }] }).formes[0].y, 1)
})

bloc('adresse de la capture : http(s) ou chemin du site seulement', () => {
  assert.equal(A.adresseCapture(' https://x.supabase.co/storage/a.png '), 'https://x.supabase.co/storage/a.png')
  assert.equal(A.adresseCapture('/api/images/a.png'), '/api/images/a.png')
  assert.equal(A.adresseCapture('data:image/png;base64,AAAA'), null)
  assert.equal(A.adresseCapture('blob:https://x/1'), null)
  assert.equal(A.adresseCapture('javascript:alert(1)'), null)
  assert.equal(A.adresseCapture('//autre.site/a.png'), null)
  assert.equal(A.adresseCapture('https://x/a b.png'), null)
  assert.equal(A.adresseCapture('https://x/' + 'a'.repeat(A.ADRESSE_MAX)), null)
  assert.equal(A.adresseCapture(42), null)
})

bloc('pointeur : coordonnees relatives bornees', () => {
  const r = { left: 100, top: 50, width: 200, height: 100 }
  assert.deepEqual(A.relatif(200, 100, r), [0.5, 0.5])
  assert.deepEqual(A.relatif(0, 0, r), [0, 0])
  assert.deepEqual(A.relatif(999, 999, r), [1, 1])
  assert.deepEqual(A.relatif(10, 10, { left: 0, top: 0, width: 0, height: 0 }), [0, 0])
})

bloc('annuler : retire la derniere forme seulement', () => {
  const c = { v: 1, formes: [{ t: 'niveau', c: 'rouge', e: 1, y: 0.1 }, { t: 'niveau', c: 'vert', e: 1, y: 0.2 }] }
  assert.deepEqual(A.annulerDerniere(c).formes, [c.formes[0]])
  assert.deepEqual(A.annulerDerniere(A.CALQUE_VIDE).formes, [])
})

bloc('migration : table additive, fermee, idempotente', () => {
  const dir = 'prisma/migrations-manual/'
  const f = readdirSync(new URL('../' + dir, import.meta.url)).find(x => x.endsWith('_capture_annotation.sql'))
  assert.ok(f, 'fichier de migration present')
  const sql = lire(dir + f)
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "CaptureAnnotation"/)
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS "CaptureAnnotation_userId_cle_key"/)
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/)
  assert.match(sql, /REVOKE ALL ON TABLE "CaptureAnnotation" FROM anon, authenticated/)
  assert.doesNotMatch(sql, /CREATE POLICY|GRANT |DROP |ALTER TABLE "(Note|Message)"/i)
  assert.doesNotMatch(lire('prisma/schema.prisma'), /CaptureAnnotation/, 'hors du schema Prisma')
})

bloc('serveur et route : bornes au userId, table absente toleree', () => {
  const s = lire('src/lib/annotation-serveur.ts')
  assert.match(s, /to_regclass\('public\."CaptureAnnotation"'\)/)
  const requetes = (s.match(/`[^`]*(from|into) public\."CaptureAnnotation"[^`]*`/g) ?? [])
  assert.equal(requetes.length, 3, 'lecture, retrait, ecriture')
  for (const req of requetes) assert.match(req, /"userId"/, 'requete bornee au membre : ' + req.slice(0, 60))
  assert.match(s, /captureDuMembre/)
  const r = lire('src/app/api/dessins/route.ts')
  assert.match(r, /getUserId/)
  assert.match(r, /status: 401/)
  assert.match(r, /validerCalque/)
  assert.match(r, /status: 503/)
})

bloc('Carnet laisse de cote : ni la synchro ni l\'extension ne lisent les calques', () => {
  const fichiers = []
  const parcourir = d => {
    for (const x of readdirSync(new URL('../' + d, import.meta.url))) {
      const p = d + '/' + x
      if (statSync(new URL('../' + p, import.meta.url)).isDirectory()) parcourir(p)
      else if (/\.tsx?$/.test(x)) fichiers.push(p)
    }
  }
  parcourir('src/app/api')
  const touchent = fichiers.filter(p => /CaptureAnnotation|annotation-serveur/.test(lire(p)))
  assert.deepEqual(touchent, ['src/app/api/dessins/route.ts'])
  assert.doesNotMatch(lire('src/app/api/notes/route.ts'), /annotation-(pur|serveur|client)/)
})

bloc('branchements : la visionneuse et les vignettes', () => {
  assert.match(lire('src/components/ImageLightbox.tsx'), /Annoter/)
  for (const p of [
    'src/components/concepts/SerieBacktest.tsx', 'src/components/rejeu/RejeuPosition.tsx',
    'src/components/mes-trades/fiche-commun.tsx', 'src/components/cours/Devoir.tsx',
    'src/components/journal-du-jour/EtudePrix.tsx', 'src/components/journal-du-jour/JournalDuJour.tsx',
  ]) assert.match(lire(p), /<AnnoterCapture /, p)
})

console.log(`\n${n} blocs ok, verifier-annotation`)
