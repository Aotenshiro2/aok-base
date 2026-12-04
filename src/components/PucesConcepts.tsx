'use client'

import { useEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { basculer, chercherConcepts, pucesAMontrer, type ConceptPropose } from '@/lib/trade-concept-pur'

// Les concepts en jeu, cochés au moment de noter un trade (choix de Brice du
// 04/12/2026). Facultatif, zéro clic obligatoire, rien de coché d'office. Quelques
// puces visibles, puis « + » pour chercher parmi tous ses concepts. Le membre qui
// n'a aucun concept ne voit rien.

export default function PucesConcepts({ concepts, selection, onChange, disponible = true }: {
  concepts: ConceptPropose[] | null
  /** Faux tant que la table TradeConcept n'existe pas : rien ne s'affiche. */
  disponible?: boolean
  selection: string[]
  onChange: (ids: string[]) => void
}) {
  const [cherche, setCherche] = useState(false)
  const [saisie, setSaisie] = useState('')
  const champ = useRef<HTMLInputElement>(null)
  useEffect(() => { if (cherche) champ.current?.focus() }, [cherche])

  if (!disponible) return null
  if (!concepts || concepts.length === 0) return null

  const visibles = pucesAMontrer(concepts, selection)
  const trouves = cherche ? chercherConcepts(concepts, saisie) : []

  const puce = (c: ConceptPropose, onClick: () => void) => {
    const coche = selection.includes(c.id)
    return (
      <button key={c.id} type="button" onClick={onClick} aria-pressed={coche}
        title={c.lieALaNote ? 'Déjà sur la note de ce trade' : undefined}
        className="touch-target inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full max-w-[160px]"
        style={coche
          ? { background: c.color, color: '#fff', border: `1px solid ${c.color}` }
          : { color: 'var(--node-title)', border: '1px solid var(--node-border)' }}>
        {!coche && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: c.color }} />}
        <span className="truncate">{c.name}</span>
      </button>
    )
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Concepts en jeu">
        <span className="text-[10px] uppercase tracking-wide mr-0.5" style={{ color: 'var(--node-meta)' }}>Concepts en jeu</span>
        {visibles.map(c => puce(c, () => onChange(basculer(selection, c.id))))}
        {concepts.length > visibles.length || cherche ? (
          <button type="button" onClick={() => { setCherche(v => !v); setSaisie('') }}
            aria-label={cherche ? 'Fermer la recherche' : 'Chercher parmi tes concepts'}
            className="touch-target w-6 h-6 inline-flex items-center justify-center rounded-full"
            style={{ color: 'var(--node-meta)', border: '1px dashed var(--node-border)' }}>
            {cherche ? <X size={12} /> : <Plus size={12} />}
          </button>
        ) : null}
      </div>
      {cherche && (
        <div className="canvas-float-pill p-1.5 space-y-1.5">
          <input ref={champ} value={saisie} onChange={e => setSaisie(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') { e.preventDefault(); setCherche(false) }
              if (e.key === 'Enter') {
                e.preventDefault()
                if (trouves[0]) { onChange(basculer(selection, trouves[0].id)); setSaisie('') }
              }
            }}
            placeholder="Chercher un concept…"
            className="w-full text-xs rounded-md px-2 py-1 bg-transparent"
            style={{ border: '1px solid var(--node-border)', color: 'var(--node-title)' }} />
          <div className="flex flex-wrap gap-1">
            {trouves.length === 0
              ? <span className="text-[11px]" style={{ color: 'var(--node-meta)' }}>Aucun concept à ce nom.</span>
              : trouves.map(c => puce(c, () => onChange(basculer(selection, c.id))))}
          </div>
        </div>
      )}
    </div>
  )
}
