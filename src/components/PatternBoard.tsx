'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Plus, Trash2, Shield, ChevronDown, Compass, AlertTriangle, Image as ImageIcon, Loader2, X } from 'lucide-react'
import { MAX_CAPTURES, MAX_OCTETS, TYPES_IMAGE } from '@/lib/pattern-captures-pur'

export type PatternData = {
  id: string
  name: string
  area: string | null
  trigger: string | null
  thoughts: string | null
  emotions: string | null
  behaviors: string | null
  actions: string | null
  decisionShift: string | null
  perceptionShift: string | null
  mistake: string | null
  correction: string | null
  captures?: string[]
}

type RungKey = 'trigger' | 'thoughts' | 'emotions' | 'behaviors' | 'actions' | 'decisionShift' | 'perceptionShift' | 'mistake'

// L'escalade du déclencheur (calme) à l'erreur (à chaud) — couleurs qui montent
const RUNGS: { key: RungKey; label: string; hint: string; color: string }[] = [
  { key: 'trigger', label: 'Déclencheur', hint: 'Le détonateur : un SL, un trade raté, une grosse perte…', color: '#3b82f6' },
  { key: 'thoughts', label: 'Pensées', hint: 'Les pensées automatiques (« je peux pas rater ça »…)', color: '#60a5fa' },
  { key: 'emotions', label: 'Émotions', hint: 'L\'escalade : frustration → colère, doute → anxiété', color: '#fbbf24' },
  { key: 'behaviors', label: 'Comportements', hint: 'Le corps, l\'attention (penché sur l\'écran, mâchoire serrée…)', color: '#f59e0b' },
  { key: 'actions', label: 'Actions', hint: 'Ce que tu fais (checker le PnL sans arrêt…)', color: '#fb923c' },
  { key: 'decisionShift', label: 'Décision', hint: 'Comment ta prise de décision se déforme', color: '#f97316' },
  { key: 'perceptionShift', label: 'Perception du marché', hint: 'Ta lecture qui dérape (tu lis trop dans le prix…)', color: '#ef4444' },
  { key: 'mistake', label: 'L\'erreur', hint: 'L\'erreur d\'exécution finale', color: '#dc2626' },
]
const AREAS = ['avidité', 'peur', 'tilt', 'confiance', 'discipline']

function patch(id: string, field: string, value: string) {
  return fetch('/api/patterns', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, [field]: value }),
  })
}

export type CaptureDeNote = {
  id: string
  src: string
  noteId: string
  noteTitre: string | null
  date: string
}

const TYPES_ACCEPTES = Object.keys(TYPES_IMAGE)

function lireFichier(f: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('lecture'))
    r.readAsDataURL(f)
  })
}

async function messageErreur(res: Response): Promise<string> {
  if (res.status === 401) return 'Ta session a expiré : reconnecte-toi puis réessaie.'
  try {
    const j = await res.json()
    if (j && typeof j.error === 'string') return j.error
  } catch { /* corps vide */ }
  return `Ça n'a pas marché (erreur ${res.status}). Réessaie.`
}

// Captures d'une fiche (03/12/2026) : le déclencheur montré, pas seulement écrit.
// Une écriture à la fois ; retirer une capture ne supprime aucun fichier.
function CapturesFiche({ patternId, initial, capturesNotes }: { patternId: string; initial: string[]; capturesNotes: CaptureDeNote[] }) {
  const [captures, setCaptures] = useState<string[]>(initial)
  const [occupe, setOccupe] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [choix, setChoix] = useState<null | 'menu' | 'notes' | 'nouvelle'>(null)
  const [agrandie, setAgrandie] = useState<string | null>(null)
  const zoneCollage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (choix === 'nouvelle') zoneCollage.current?.focus()
  }, [choix])

  useEffect(() => {
    if (!agrandie) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setAgrandie(null) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [agrandie])

  const plein = captures.length >= MAX_CAPTURES

  const enregistrer = async (next: string[]): Promise<boolean> => {
    try {
      const res = await fetch('/api/patterns', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: patternId, captures: next }),
      })
      if (!res.ok) { setErreur(await messageErreur(res)); return false }
      setCaptures(next)
      return true
    } catch {
      setErreur('Connexion impossible. Vérifie ta connexion et réessaie.')
      return false
    }
  }

  const ajouterDepuisNote = async (src: string) => {
    if (occupe) return
    if (captures.includes(src)) { setErreur('Cette capture est déjà sur la fiche.'); return }
    if (plein) { setErreur(`${MAX_CAPTURES} captures au plus par fiche.`); return }
    setOccupe('Ajout…'); setErreur(null)
    try { if (await enregistrer([...captures, src])) setChoix(null) } finally { setOccupe(null) }
  }

  const ajouterFichier = async (f: Blob | null | undefined) => {
    if (occupe || !f) return
    if (!TYPES_ACCEPTES.includes(f.type)) { setErreur('Seules les images PNG, JPEG, WebP ou GIF sont acceptées.'); return }
    if (f.size > MAX_OCTETS) { setErreur('Image trop lourde (8 Mo au plus).'); return }
    if (plein) { setErreur(`${MAX_CAPTURES} captures au plus par fiche.`); return }
    setOccupe('Envoi de l\'image…'); setErreur(null)
    try {
      let imageDataUrl: string
      try { imageDataUrl = await lireFichier(f) } catch { setErreur('Impossible de lire cette image.'); return }
      let res: Response
      try {
        res = await fetch('/api/patterns/capture', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageDataUrl }),
        })
      } catch { setErreur('Connexion impossible. Vérifie ta connexion et réessaie.'); return }
      if (!res.ok) { setErreur(await messageErreur(res)); return }
      const { url } = await res.json()
      if (typeof url !== 'string') { setErreur('Réponse inattendue du serveur. Réessaie.'); return }
      setOccupe('Ajout…')
      if (await enregistrer([...captures, url])) setChoix(null)
    } finally { setOccupe(null) }
  }

  const retirer = async (src: string) => {
    if (occupe) return
    setOccupe('Retrait…'); setErreur(null)
    try { await enregistrer(captures.filter(c => c !== src)) } finally { setOccupe(null) }
  }

  const onPaste = (e: React.ClipboardEvent) => {
    const item = Array.from(e.clipboardData.items).find(i => i.kind === 'file' && i.type.startsWith('image/'))
    if (!item) { setErreur('Rien à coller : copie d\'abord une image (capture d\'écran).'); return }
    e.preventDefault()
    void ajouterFichier(item.getAsFile())
  }

  const bouton = { color: '#3b82f6', border: '1px solid rgba(59,130,246,0.35)' }

  return (
    <div className="mt-3" data-section="captures">
      <div className="flex items-center gap-2 mb-1.5">
        <ImageIcon size={13} style={{ color: '#3b82f6' }} />
        <span className="text-[11px] font-medium flex-1" style={{ color: '#3b82f6' }}>Captures : le déclencheur montré</span>
        {occupe && <span className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--node-meta)' }}><Loader2 size={12} className="animate-spin" />{occupe}</span>}
        {!plein && (
          <button onClick={() => { setErreur(null); setChoix(c => c ? null : 'menu') }} disabled={!!occupe}
            className="text-[11px] font-medium px-2 py-0.5 rounded-md disabled:opacity-50" style={bouton}>
            {choix ? 'Fermer' : 'Ajouter'}
          </button>
        )}
      </div>

      {captures.length === 0 && !choix && (
        <p className="text-[12px]" style={{ color: 'var(--node-meta)' }}>Aucune capture. Ajoute celle où tu vois le déclencheur arriver.</p>
      )}

      {captures.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {captures.map(src => (
            <div key={src} className="relative group rounded-lg overflow-hidden" style={{ border: '1px solid var(--node-border)', background: 'var(--canvas-bg)' }}>
              <button onClick={() => setAgrandie(src)} className="block w-full" title="Agrandir">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="Capture de la fiche" className="w-full h-20 object-cover" loading="lazy" />
              </button>
              <button onClick={() => retirer(src)} disabled={!!occupe} title="Retirer de la fiche (le fichier reste dans tes notes)"
                className="absolute top-1 right-1 p-0.5 rounded-md disabled:opacity-50"
                style={{ background: 'rgba(0,0,0,0.6)', color: '#fff' }}>
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {choix === 'menu' && (
        <div className="mt-2 flex gap-2">
          <button onClick={() => setChoix('notes')} className="text-[12px] px-2.5 py-1 rounded-md" style={bouton}>Depuis mes notes</button>
          <button onClick={() => setChoix('nouvelle')} className="text-[12px] px-2.5 py-1 rounded-md" style={bouton}>Une nouvelle</button>
        </div>
      )}

      {choix === 'notes' && (
        <div className="mt-2 rounded-xl p-2" style={{ background: 'var(--canvas-bg)', border: '1px solid var(--node-border)' }}>
          <p className="text-[11px] mb-1.5" style={{ color: 'var(--node-meta)' }}>Tes captures les plus récentes. Un clic l&apos;ajoute à la fiche.</p>
          {capturesNotes.length === 0 ? (
            <p className="text-[12px]" style={{ color: 'var(--node-meta)' }}>Aucune capture dans tes notes pour l&apos;instant.</p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-64 overflow-y-auto">
              {capturesNotes.map(c => {
                const deja = captures.includes(c.src)
                return (
                  <button key={c.id} onClick={() => ajouterDepuisNote(c.src)} disabled={!!occupe || deja}
                    title={(c.noteTitre?.trim() || 'Note') + (deja ? ' (déjà sur la fiche)' : '')}
                    className="rounded-md overflow-hidden disabled:opacity-40" style={{ border: '1px solid var(--node-border)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.src} alt={c.noteTitre ?? 'Capture'} className="w-full h-14 object-cover" loading="lazy" />
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {choix === 'nouvelle' && (
        <div ref={zoneCollage} tabIndex={0} onPaste={onPaste}
          className="mt-2 rounded-xl p-3 text-center outline-none focus:ring-2 focus:ring-blue-400/40"
          style={{ background: 'var(--canvas-bg)', border: '1px dashed var(--node-border)' }}>
          <p className="text-[12px] mb-2" style={{ color: 'var(--node-meta)' }}>Colle une capture ici (Ctrl+V) ou choisis un fichier.</p>
          <label className="inline-block text-[12px] px-2.5 py-1 rounded-md cursor-pointer" style={bouton}>
            Choisir un fichier
            <input type="file" accept={TYPES_ACCEPTES.join(',')} className="hidden" disabled={!!occupe}
              onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; void ajouterFichier(f) }} />
          </label>
        </div>
      )}

      {erreur && <p className="mt-1.5 text-[12px]" role="alert" style={{ color: '#ef4444' }}>{erreur}</p>}

      {agrandie && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6" style={{ background: 'rgba(0,0,0,0.8)' }}
          onClick={() => setAgrandie(null)} role="dialog" aria-label="Capture agrandie">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={agrandie} alt="Capture agrandie" className="max-w-full max-h-full rounded-lg" />
          <button onClick={() => setAgrandie(null)} className="absolute top-4 right-4 p-1.5 rounded-md" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff' }} title="Fermer">
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

function PatternCard({ p, onDelete, capturesNotes }: { p: PatternData; onDelete: () => void; capturesNotes: CaptureDeNote[] }) {
  const [area, setArea] = useState(p.area ?? '')
  const [open, setOpen] = useState(true)

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)', boxShadow: 'var(--node-shadow)' }}>
      {/* En-tête */}
      <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: open ? '1px solid var(--float-border)' : 'none' }}>
        <button onClick={() => setOpen(o => !o)} className="flex-shrink-0" style={{ color: 'var(--node-meta)' }} title={open ? 'Replier' : 'Déplier'}>
          <ChevronDown size={16} style={{ transform: open ? 'none' : 'rotate(-90deg)', transition: 'transform 0.2s' }} />
        </button>
        <input
          aria-label="Nom du pattern"
          defaultValue={p.name}
          onBlur={e => { if (e.target.value.trim() && e.target.value !== p.name) patch(p.id, 'name', e.target.value.trim()) }}
          className="flex-1 min-w-0 bg-transparent text-sm font-semibold outline-none"
          style={{ color: 'var(--node-title)' }}
        />
        <div className="flex items-center gap-1 flex-shrink-0">
          {AREAS.map(a => (
            <button
              key={a}
              onClick={() => { const next = area === a ? '' : a; setArea(next); patch(p.id, 'area', next) }}
              className="text-[10px] px-1.5 py-0.5 rounded-full border transition-colors"
              style={area === a ? { borderColor: 'var(--node-title)', color: 'var(--node-title)' } : { borderColor: 'var(--node-border)', color: 'var(--node-meta)' }}
            >
              {a}
            </button>
          ))}
        </div>
        <button onClick={onDelete} className="flex-shrink-0 p-1 rounded-md" style={{ color: 'var(--node-meta)' }} title="Supprimer cette fiche"
          onMouseEnter={e => { e.currentTarget.style.color = '#ef4444' }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--node-meta)' }}>
          <Trash2 size={14} />
        </button>
      </div>

      {open && (
        <div className="px-4 py-3">
          {/* L'escalier */}
          <div className="space-y-2">
            {RUNGS.map((r, i) => (
              <div key={r.key} className="flex gap-2.5">
                <div className="flex flex-col items-center flex-shrink-0 pt-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: r.color }} />
                  {i < RUNGS.length - 1 && <span className="w-px flex-1 mt-1" style={{ background: 'var(--node-border)' }} />}
                </div>
                <div className="flex-1 min-w-0 pb-1">
                  <div className="text-[11px] font-medium mb-0.5" style={{ color: r.color }}>{r.label}</div>
                  <textarea
                    defaultValue={p[r.key] ?? ''}
                    onBlur={e => { if (e.target.value !== (p[r.key] ?? '')) patch(p.id, r.key, e.target.value) }}
                    aria-label={r.label}
                    placeholder={r.hint}
                    rows={1}
                    className="w-full resize-y rounded-lg px-2.5 py-1.5 text-[13px] outline-none"
                    style={{ background: 'var(--canvas-bg)', border: '1px solid var(--node-border)', color: 'var(--node-title)', minHeight: 34 }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Garde-fou : la phrase corrective à injecter tôt */}
          <div className="mt-3 rounded-xl p-3" style={{ background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.3)' }}>
            <div className="flex items-center gap-1.5 mb-1">
              <Shield size={13} style={{ color: '#22c55e' }} />
              <span className="text-[11px] font-medium" style={{ color: '#22c55e' }}>Garde-fou — la phrase à te dire au déclencheur</span>
            </div>
            <textarea
              defaultValue={p.correction ?? ''}
              onBlur={e => { if (e.target.value !== (p.correction ?? '')) patch(p.id, 'correction', e.target.value) }}
              aria-label="Garde-fou, la phrase à te dire au déclencheur"
              placeholder="« Respire, observe, exécute le plan. » — ta logique de correction en temps réel"
              rows={1}
              className="w-full resize-y rounded-lg px-2.5 py-1.5 text-[13px] outline-none"
              style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)', color: 'var(--node-title)', minHeight: 34 }}
            />
          </div>

          <CapturesFiche patternId={p.id} initial={p.captures ?? []} capturesNotes={capturesNotes} />
        </div>
      )}
    </div>
  )
}

export type MomentEmotionnel = {
  id: string
  grade: string
  phrase: string
  date: string
  noteId: string | null
  noteTitre: string | null
}

// 0.5 : ses trades jugés C/D pour une cause émotionnelle. C'est la matière d'une fiche :
// un clic en fait une fiche dont le déclencheur est sa propre phrase.
function MomentsACartographier({ moments, onCreer, creating }: { moments: MomentEmotionnel[]; onCreer: (m: MomentEmotionnel) => void; creating: boolean }) {
  const [open, setOpen] = useState(true)
  if (moments.length === 0) return null
  return (
    <div className="rounded-2xl mb-5" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-2 px-4 py-3 text-left">
        <AlertTriangle size={14} style={{ color: '#f59e0b' }} />
        <span className="text-sm font-semibold flex-1" style={{ color: 'var(--node-title)' }}>
          Tes moments à cartographier ({moments.length})
        </span>
        <ChevronDown size={15} style={{ color: 'var(--node-meta)', transform: open ? 'none' : 'rotate(-90deg)', transition: 'transform 0.2s' }} />
      </button>
      {open && (
        <div className="px-4 pb-3">
          <p className="text-xs mb-2.5" style={{ color: 'var(--node-meta)' }}>
            Tes trades notés C ou D pour une cause émotionnelle, avec ta phrase. Un moment qui revient mérite sa fiche.
          </p>
          <div className="space-y-2">
            {moments.map(m => (
              <div key={m.id} className="rounded-xl px-3 py-2" style={{ background: 'var(--canvas-bg)', border: '1px solid var(--node-border)' }}>
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[10px] font-bold px-1.5 rounded" style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444' }}>{m.grade}</span>
                  <span className="text-[11px]" style={{ color: 'var(--node-meta)' }}>
                    {new Date(m.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                  </span>
                  {m.noteId && (
                    <Link href={`/notes/${m.noteId}`} className="text-[11px] underline truncate" style={{ color: 'var(--node-meta)' }}>
                      {m.noteTitre?.trim() || 'Ouvrir la note'}
                    </Link>
                  )}
                  <span className="flex-1" />
                  <button onClick={() => onCreer(m)} disabled={creating}
                    className="text-[11px] font-medium px-2 py-0.5 rounded-md shrink-0 disabled:opacity-50"
                    style={{ color: '#3b82f6', border: '1px solid rgba(59,130,246,0.35)' }}>
                    En faire une fiche
                  </button>
                </div>
                <p className="text-[13px]" style={{ color: 'var(--node-title)' }}>{m.phrase}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function PatternBoard({ initial, moments = [], capturesNotes = [] }: { initial: PatternData[]; moments?: MomentEmotionnel[]; capturesNotes?: CaptureDeNote[] }) {
  const [patterns, setPatterns] = useState<PatternData[]>(initial)
  const [creating, setCreating] = useState(false)

  const creerDepuis = async (m: MomentEmotionnel) => {
    if (creating) return
    setCreating(true)
    try {
      const res = await fetch('/api/patterns', { method: 'POST' })
      if (!res.ok) return
      const p: PatternData = await res.json()
      await patch(p.id, 'trigger', m.phrase)
      setPatterns(prev => [{ ...p, trigger: m.phrase }, ...prev])
    } finally { setCreating(false) }
  }

  const create = async () => {
    if (creating) return
    setCreating(true)
    try {
      const res = await fetch('/api/patterns', { method: 'POST' })
      if (res.ok) { const p = await res.json(); setPatterns(prev => [p, ...prev]) }
    } finally { setCreating(false) }
  }

  const remove = async (id: string) => {
    if (!window.confirm('Supprimer cette fiche pattern ?')) return
    await fetch(`/api/patterns?id=${id}`, { method: 'DELETE' })
    setPatterns(prev => prev.filter(p => p.id !== id))
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-5 py-8">
        {/* Intention */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1">
            <Compass size={18} style={{ color: 'var(--node-title)' }} />
            <h1 className="text-xl font-bold" style={{ color: 'var(--node-title)' }}>Ton point de bascule, avant qu&apos;il n&apos;explose</h1>
          </div>
          <p className="text-sm" style={{ color: 'var(--node-meta)' }}>
            Une fiche par problème récurrent (tilt, FOMO, revenge…). Cartographie l&apos;escalade — du <span style={{ color: '#3b82f6' }}>déclencheur</span> à <span style={{ color: '#dc2626' }}>l&apos;erreur</span>. Relis-les à ton warmup. <span className="italic">Le déclencheur est le détonateur ; la vraie faille est la bombe.</span>
          </p>
        </div>

        <MomentsACartographier moments={moments} onCreer={creerDepuis} creating={creating} />

        <button
          onClick={create}
          disabled={creating}
          className="flex items-center gap-2 text-sm font-medium px-4 py-2.5 rounded-xl text-white mb-5 disabled:opacity-50"
          style={{ background: '#3b82f6' }}
        >
          <Plus size={16} /> Nouvelle fiche pattern
        </button>

        {patterns.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-5xl mb-4 opacity-30">🧭</div>
            <p className="text-sm mb-1" style={{ color: 'var(--node-title)' }}>Aucune fiche pour l&apos;instant</p>
            <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--node-meta)' }}>Crée ta première carte pour un problème que tu connais (ex. « revenge après deux SL »).</p>
          </div>
        ) : (
          <div className="space-y-4">
            {patterns.map(p => <PatternCard key={p.id} p={p} onDelete={() => remove(p.id)} capturesNotes={capturesNotes} />)}
          </div>
        )}
      </div>
    </div>
  )
}
