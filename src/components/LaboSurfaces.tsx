'use client'

/* LABO SURFACES (30/11/2026) : À SUPPRIMER une fois la piste choisie par Brice.
   Ouvre n'importe quel écran avec ?labo=surfaces : une pastille en haut permet de
   passer de l'actuel (0) aux pistes 1, 2 et 3. Le choix est gardé sur ce
   navigateur seulement ; ?labo=off la retire. Les membres ne la voient jamais. */

import { useEffect, useState } from 'react'
import './labo-surfaces.css'

const PISTES = [
  { n: '0', nom: 'Actuel' },
  { n: '1', nom: 'La feuille posée' },
  { n: '2', nom: 'Cartes claires' },
  { n: '3', nom: 'Feuille + cartes + couleur' },
]
const CLE_ACTIF = 'labo-surfaces'
const CLE_PISTE = 'labo-surfaces-piste'

function lire(cle: string) { try { return localStorage.getItem(cle) } catch { return null } }
function ecrire(cle: string, v: string | null) {
  try { if (v === null) localStorage.removeItem(cle); else localStorage.setItem(cle, v) } catch { /* navigation privée */ }
}

export default function LaboSurfaces() {
  const [actif, setActif] = useState(false)
  const [piste, setPiste] = useState('0')

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('labo')
    if (p === 'surfaces') ecrire(CLE_ACTIF, '1')
    if (p === 'off') { ecrire(CLE_ACTIF, null); ecrire(CLE_PISTE, null) }
    const on = lire(CLE_ACTIF) === '1'
    setActif(on)
    if (on) setPiste(lire(CLE_PISTE) ?? '1')
  }, [])

  useEffect(() => {
    const html = document.documentElement
    if (actif && piste !== '0') html.dataset.surfaces = piste
    else delete html.dataset.surfaces
    return () => { delete html.dataset.surfaces }
  }, [actif, piste])

  if (!actif) return null
  const choisir = (n: string) => { setPiste(n); ecrire(CLE_PISTE, n) }

  return (
    <div
      className="canvas-float-pill"
      style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 60, display: 'flex', alignItems: 'center', gap: 4, padding: 4, fontSize: 12, maxWidth: 'calc(100vw - 120px)', overflowX: 'auto' }}
    >
      <span style={{ padding: '0 6px', color: 'var(--node-meta)', whiteSpace: 'nowrap' }}>Labo</span>
      {PISTES.map(p => (
        <button
          key={p.n}
          onClick={() => choisir(p.n)}
          title={p.nom}
          style={{
            border: 'none', cursor: 'pointer', borderRadius: 7, padding: '4px 10px', whiteSpace: 'nowrap',
            background: piste === p.n ? 'var(--node-title)' : 'transparent',
            color: piste === p.n ? 'var(--canvas-bg)' : 'var(--node-title)',
            transition: 'background .2s, color .2s',
          }}
        >
          {p.n}<span className="hidden sm:inline"> · {p.nom}</span>
        </button>
      ))}
    </div>
  )
}
