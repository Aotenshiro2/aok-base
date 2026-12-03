'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Maximize2, X } from 'lucide-react'
import { cibleDe, demandeFermeture, echapFerme, urlPanneau, urlPleinEcran } from '@/lib/panneau-note-pur'

// La note en panneau à droite de la carte (choix du 03/12/2026) : la carte
// reste visible à gauche, Echap ou la croix referment, « Plein écran » ouvre
// le poste de travail comme avant. `src` : pour l'aperçu local seulement.

export default function PanneauNote({ noteId, titre, onFermer, src }: {
  noteId: string; titre: string; onFermer: () => void; src?: string
}) {
  const [charge, setCharge] = useState(false)
  useEffect(() => { setCharge(false) }, [noteId])

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (echapFerme({ key: e.key, defaultPrevented: e.defaultPrevented, cible: cibleDe(e.target) })) {
        e.preventDefault()
        onFermer()
      }
    }
    const message = (e: MessageEvent) => { if (demandeFermeture(e.origin, window.location.origin, e.data)) onFermer() }
    window.addEventListener('keydown', touche)
    window.addEventListener('message', message)
    return () => { window.removeEventListener('keydown', touche); window.removeEventListener('message', message) }
  }, [onFermer])

  return (
    <aside aria-label={`Note : ${titre}`} className="panneau-note"
      style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, zIndex: 60,
        width: 'min(760px, 100vw)', display: 'flex', flexDirection: 'column',
        background: 'var(--node-bg)', borderLeft: '1px solid var(--node-border)',
        boxShadow: '-12px 0 32px rgba(0,0,0,0.18)',
      }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px 8px 14px', borderBottom: '1px solid var(--float-border)', flexShrink: 0 }}>
        <span className="text-sm font-semibold truncate" style={{ color: 'var(--node-title)', flex: 1, minWidth: 0 }}>{titre}</span>
        <span className="text-[10px] hidden sm:inline" style={{ color: 'var(--node-meta)' }}>Echap pour revenir à la carte</span>
        <Link href={urlPleinEcran(noteId)} title="Ouvrir en plein écran" aria-label="Ouvrir en plein écran"
          className="touch-target p-1.5 rounded-md" style={{ color: 'var(--node-meta)' }}>
          <Maximize2 size={15} />
        </Link>
        <button type="button" onClick={onFermer} title="Fermer (Echap)" aria-label="Fermer"
          className="touch-target p-1.5 rounded-md" style={{ color: 'var(--node-meta)' }}>
          <X size={16} />
        </button>
      </div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        {!charge && (
          <p className="text-xs" aria-busy="true" style={{ position: 'absolute', top: 16, left: 16, color: 'var(--node-meta)' }}>
            Ouverture de la note…
          </p>
        )}
        <iframe key={noteId} src={src ?? urlPanneau(noteId)} title={titre} onLoad={() => setCharge(true)}
          style={{ width: '100%', height: '100%', border: 0, opacity: charge ? 1 : 0, transition: 'opacity .15s' }} />
      </div>
    </aside>
  )
}
