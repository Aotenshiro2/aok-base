'use client'

// Dessin d'un calque d'annotation par-dessus une image (07/12/2026, lot A).
// Le SVG couvre exactement la boîte de l'image ; les formes, en coordonnées
// relatives 0 à 1, sont converties en pixels selon la taille affichée.
import { useEffect, useState, type RefObject } from 'react'
import { COULEURS, pixelsEpaisseur, pixelsTexte, pointeFleche, type Forme } from '@/lib/annotation-pur'

/** Taille affichée d'un élément, suivie au redimensionnement. */
export function useTaille(ref: RefObject<HTMLElement | null>): { l: number; h: number } {
  const [t, setT] = useState({ l: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const lire = () => setT({ l: el.clientWidth, h: el.clientHeight })
    lire()
    const ro = new ResizeObserver(lire)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return t
}

function FormeSvg({ f, l, h }: { f: Forme; l: number; h: number }) {
  const couleur = COULEURS[f.c]
  const ep = pixelsEpaisseur(f.e, l)
  const trait = { stroke: couleur, strokeWidth: ep, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
  switch (f.t) {
    case 'trait': {
      let d = ''
      for (let i = 0; i + 1 < f.p.length; i += 2) d += `${i ? 'L' : 'M'}${(f.p[i] * l).toFixed(1)} ${(f.p[i + 1] * h).toFixed(1)}`
      return <path d={d} {...trait} />
    }
    case 'fleche': {
      const ax = f.a[0] * l, ay = f.a[1] * h, bx = f.b[0] * l, by = f.b[1] * h
      const [x1, y1, x2, y2] = pointeFleche(ax, ay, bx, by, Math.max(10, ep * 4))
      return (
        <g>
          <line x1={ax} y1={ay} x2={bx} y2={by} {...trait} />
          <polygon points={`${bx},${by} ${x1},${y1} ${x2},${y2}`} fill={couleur} stroke={couleur} strokeWidth={1} strokeLinejoin="round" />
        </g>
      )
    }
    case 'rect': {
      const x = Math.min(f.a[0], f.b[0]) * l, y = Math.min(f.a[1], f.b[1]) * h
      const w = Math.abs(f.b[0] - f.a[0]) * l, hh = Math.abs(f.b[1] - f.a[1]) * h
      return <rect x={x} y={y} width={w} height={hh} {...trait} fill={couleur} fillOpacity={0.12} />
    }
    case 'niveau':
      return <line x1={0} y1={f.y * h} x2={l} y2={f.y * h} {...trait} strokeDasharray={f.e === 2 ? undefined : `${ep * 4} ${ep * 2.5}`} />
    case 'texte': {
      const taille = pixelsTexte(f.e, l)
      return (
        <text x={f.a[0] * l} y={f.a[1] * h} fill={couleur} fontSize={taille} fontWeight={700} dominantBaseline="middle"
          style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,0.75)', strokeWidth: Math.max(2, taille / 6), fontFamily: 'system-ui, sans-serif' }}>
          {f.s}
        </text>
      )
    }
  }
}

export default function CalqueSvg({ formes, l, h }: { formes: Forme[]; l: number; h: number }) {
  if (!l || !h || formes.length === 0) return null
  return (
    <svg width={l} height={h} viewBox={`0 0 ${l} ${h}`} aria-hidden
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', overflow: 'visible' }}>
      {formes.map((f, i) => <FormeSvg key={i} f={f} l={l} h={h} />)}
    </svg>
  )
}
