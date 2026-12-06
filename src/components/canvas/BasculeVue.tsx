'use client'

import { LayoutGrid, Share2 } from 'lucide-react'
import type { VueAccueil } from '@/lib/graphe-canvas-pur'

/** La bascule de l'accueil entre la carte des notes (par défaut) et la Vue
 *  concepts (06/12/2026). Deux boutons dans une pilule, à côté du titre : un
 *  geste, rien d'autre à apprendre. Petit et sans dépendance : la vue
 *  elle-même se charge à part, seulement quand on la demande. */
export function BasculeVue({ vue, onChanger }: { vue: VueAccueil; onChanger: (v: VueAccueil) => void }) {
  const options: { v: VueAccueil; libelle: string; Icone: typeof LayoutGrid; aide: string }[] = [
    { v: 'carte', libelle: 'Carte', Icone: LayoutGrid, aide: 'Tes notes posées sur la carte' },
    { v: 'concepts', libelle: 'Concepts', Icone: Share2, aide: 'Tes concepts, reliés par les notes qu’ils partagent' },
  ]
  return (
    <div className="canvas-float-pill" role="group" aria-label="Vue de l'accueil" style={{ display: 'flex', alignItems: 'center', gap: 2, padding: 3 }}>
      {options.map(({ v, libelle, Icone, aide }) => {
        const actif = vue === v
        return (
          <button
            key={v}
            type="button"
            aria-pressed={actif}
            title={aide}
            onClick={() => { if (!actif) onChanger(v) }}
            style={{
              display: 'flex', alignItems: 'center', gap: 5,
              padding: '5px 10px', borderRadius: 999, border: 'none', cursor: 'pointer',
              fontSize: 12, fontWeight: actif ? 600 : 500,
              background: actif ? 'var(--node-title)' : 'transparent',
              color: actif ? 'var(--node-bg)' : 'var(--node-meta)',
              transition: 'background 150ms, color 150ms',
            }}
          >
            <Icone size={13} aria-hidden />
            {libelle}
          </button>
        )
      })}
    </div>
  )
}
