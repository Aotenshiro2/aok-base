'use client'

/* Table d'étude, brique A (30/11/2026) : le petit tiroir « Ça te rappelle
   peut-être… », en bas à gauche du canvas d'accueil, juste au-dessus du bac des
   notes. Il apparaît quand l'élève ouvre ou pose une note, et seulement s'il a
   quelque chose à proposer. Rien n'est posé sans un clic sur « Poser à côté ».
   Logique de choix : lib/concepts/rappels-pur.ts, route /api/canvas/:id/rappels. */

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { formatRelativeTime } from '@/lib/utils'

export type RappelAffiche = {
  id: string
  titre: string
  horodatage: number
  concept: string
  extrait: string
}

export function RappelsTiroir({ canvasId, ancreNoteId, dejaPosees, onPoser }: {
  canvasId: string
  ancreNoteId: string | null
  /** Notes présentes sur le canvas à l'écran (le serveur ne voit que la base). */
  dejaPosees: Set<string>
  onPoser: (noteId: string) => Promise<boolean> | boolean
}) {
  const [rappels, setRappels] = useState<RappelAffiche[]>([])
  const [ferme, setFerme] = useState(false)
  const [enCours, setEnCours] = useState<string | null>(null)

  useEffect(() => {
    setRappels([])
    setFerme(false)
    if (!ancreNoteId) return
    let annule = false
    fetch(`/api/canvas/${canvasId}/rappels?noteId=${encodeURIComponent(ancreNoteId)}`)
      .then(r => (r.ok ? r.json() : { rappels: [] }))
      .then((d: { rappels?: RappelAffiche[] }) => { if (!annule) setRappels(d.rappels ?? []) })
      .catch(() => { /* rien à proposer, le tiroir reste caché */ })
    return () => { annule = true }
  }, [canvasId, ancreNoteId])

  const visibles = rappels.filter(r => !dejaPosees.has(r.id))
  if (ferme || !ancreNoteId || visibles.length === 0) return null

  return (
    <div
      className="canvas-float-pill"
      style={{ width: 290, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}
      role="complementary"
      aria-label="Ça te rappelle peut-être"
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--node-title)' }}>Ça te rappelle peut-être…</span>
        <button
          onClick={() => setFerme(true)}
          title="Fermer"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--node-meta)', padding: 2, display: 'flex' }}
        >
          <X size={13} />
        </button>
      </div>
      {visibles.map(r => (
        <div key={r.id} style={{ borderTop: '1px solid var(--float-border)', paddingTop: 7, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--node-title)', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', flex: 1 }}>
              {r.titre}
            </span>
            <span style={{ fontSize: 10, color: 'var(--node-meta)', flexShrink: 0 }}>
              {formatRelativeTime(new Date(r.horodatage))}
            </span>
          </div>
          <span style={{ fontSize: 10.5, color: 'var(--node-meta)' }}>
            Concept en commun : <strong style={{ color: 'var(--node-preview)', fontWeight: 600 }}>{r.concept}</strong>
          </span>
          {r.extrait && (
            <span style={{ fontSize: 11, color: 'var(--node-preview)', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {r.extrait}
            </span>
          )}
          <button
            disabled={enCours === r.id}
            onClick={async () => {
              setEnCours(r.id)
              try { await onPoser(r.id) } finally { setEnCours(null) }
            }}
            style={{
              alignSelf: 'flex-start', marginTop: 2, fontSize: 11, fontWeight: 600,
              color: '#3b82f6', background: 'none', border: '1px solid rgba(59,130,246,0.35)',
              borderRadius: 6, padding: '3px 9px', cursor: enCours === r.id ? 'wait' : 'pointer',
            }}
          >
            Poser à côté
          </button>
        </div>
      ))}
    </div>
  )
}
