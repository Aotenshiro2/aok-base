'use client'

/* Table d'étude, brique B (30/11/2026) : le choix rapide du sens d'un lien.
   S'ouvre juste après le tracé d'un lien entre deux notes, et au clic sur un
   lien existant. Un clic = le libellé est posé. Ignorer (clic à côté, Échap)
   = lien sans libellé, comme avant. Les libellés : canvas/sensDuLien.ts. */

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { SENS_DU_LIEN, LONGUEUR_MAX_AUTRE, estSensPropose, libelleAutre } from './sensDuLien'

export type SensOuvert = {
  edgeId: string; x: number; y: number; label: string | null; existant: boolean
  /** Brique C : le lien relie deux notes, on peut écrire leur « 1 + 1 = 3 ». */
  entreNotes?: boolean
}

export function SensDuLienChoix({ ouvert, onChoisir, onSupprimer, onFermer, onEcrire }: {
  ouvert: SensOuvert
  onChoisir: (label: string | null) => void
  onSupprimer: () => void
  onFermer: () => void
  onEcrire?: () => void
}) {
  const [autre, setAutre] = useState(ouvert.label && !estSensPropose(ouvert.label) ? ouvert.label : '')
  const [autreOuvert, setAutreOuvert] = useState(!!autre)
  const boite = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    const clic = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as globalThis.Node)) onFermer() }
    window.addEventListener('keydown', touche)
    // Au prochain tour : le clic qui a ouvert le choix ne doit pas le refermer.
    const t = setTimeout(() => window.addEventListener('mousedown', clic), 0)
    return () => { window.removeEventListener('keydown', touche); window.removeEventListener('mousedown', clic); clearTimeout(t) }
  }, [onFermer])

  // Reste dans l'écran, centré sur le point du lien.
  const largeur = 230
  const left = Math.max(8, Math.min(ouvert.x - largeur / 2, (typeof window !== 'undefined' ? window.innerWidth : 1200) - largeur - 8))
  const top = Math.max(8, Math.min(ouvert.y + 10, (typeof window !== 'undefined' ? window.innerHeight : 800) - 220))

  const puce = (actif: boolean): CSSProperties => ({
    fontSize: 11.5, padding: '4px 9px', borderRadius: 999, cursor: 'pointer',
    border: `1px solid ${actif ? '#3b82f6' : 'var(--node-border)'}`,
    background: actif ? 'rgba(59,130,246,0.12)' : 'var(--node-bg)',
    color: actif ? '#3b82f6' : 'var(--node-title)',
  })

  return (
    <div
      ref={boite}
      className="canvas-float-pill"
      role="dialog"
      aria-label="Ce lien, c'est quoi ?"
      style={{ position: 'fixed', left, top, width: largeur, zIndex: 60, padding: '9px 10px', display: 'flex', flexDirection: 'column', gap: 7 }}
    >
      <span style={{ fontSize: 11, color: 'var(--node-meta)' }}>Ce lien, c&apos;est quoi ?</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {SENS_DU_LIEN.map(s => (
          <button key={s} style={puce(ouvert.label === s)} onClick={() => onChoisir(s)}>{s}</button>
        ))}
        <button style={puce(autreOuvert)} onClick={() => setAutreOuvert(o => !o)}>autre</button>
      </div>
      {autreOuvert && (
        <form
          onSubmit={e => { e.preventDefault(); onChoisir(libelleAutre(autre)) }}
          style={{ display: 'flex', gap: 5 }}
        >
          <input
            autoFocus value={autre} maxLength={LONGUEUR_MAX_AUTRE}
            onChange={e => setAutre(e.target.value)}
            placeholder="en quelques mots"
            style={{ flex: 1, minWidth: 0, fontSize: 12, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--node-border)', background: 'var(--canvas-bg)', color: 'var(--node-title)', outline: 'none' }}
          />
          <button type="submit" style={{ ...puce(true), borderRadius: 6 }}>OK</button>
        </form>
      )}
      {ouvert.existant && ouvert.entreNotes && onEcrire && (
        <button
          onClick={onEcrire}
          style={{ fontSize: 11.5, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--node-title)', textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: 2 }}
        >
          Qu&apos;est-ce que ces deux notes t&apos;apportent ensemble ?
        </button>
      )}
      {ouvert.existant && (
        <div style={{ display: 'flex', gap: 10, borderTop: '1px solid var(--float-border)', paddingTop: 6 }}>
          {ouvert.label && (
            <button onClick={() => onChoisir(null)} style={{ fontSize: 11, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--node-meta)' }}>
              Retirer le libellé
            </button>
          )}
          <button onClick={onSupprimer} style={{ fontSize: 11, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#ef4444', marginLeft: 'auto' }}>
            Supprimer le lien
          </button>
        </div>
      )}
    </div>
  )
}
