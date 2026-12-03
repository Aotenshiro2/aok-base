'use client'

import { useEffect } from 'react'
import { MESSAGE_FERMER, cibleDe, echapFerme } from '@/lib/panneau-note-pur'

// Ouverte dans le panneau de la carte (un cadre), la note renvoie Echap à la
// carte pour qu'elle referme le panneau. Ouverte en plein écran : rien.
export default function EchapVersLaCarte() {
  useEffect(() => {
    if (window.parent === window) return
    const touche = (e: KeyboardEvent) => {
      if (echapFerme({ key: e.key, defaultPrevented: e.defaultPrevented, cible: cibleDe(e.target) })) {
        window.parent.postMessage({ type: MESSAGE_FERMER }, window.location.origin)
      }
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [])
  return null
}
