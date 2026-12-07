'use client'

// Sur une vignette de capture (série de backtest, rejeu, fiche du trade) :
// le dessin enregistré par-dessus l'image, et un petit bouton « Annoter » qui
// ouvre la capture en grand, outils de dessin ouverts (07/12/2026, lot A).
//
// À poser DANS un conteneur `relative` qui n'enveloppe que l'image : le
// calque prend la taille de ce conteneur.
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { PenLine } from 'lucide-react'
import CalqueSvg, { useTaille } from '@/components/annotation/CalqueSvg'
import ImageLightbox from '@/components/ImageLightbox'
import { annotable, annotationActive, useCalque } from '@/lib/annotation-client'

export default function AnnoterCapture({ src, coin = 'gauche' }: { src: string; coin?: 'gauche' | 'droite' }) {
  const calque = useCalque(src)
  const zone = useRef<HTMLDivElement>(null)
  const taille = useTaille(zone)
  const [ouvert, setOuvert] = useState(false)
  if (!annotable(src)) return null
  const formes = calque?.formes ?? []
  const actif = annotationActive() !== false
  return (
    <>
      <div ref={zone} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <CalqueSvg formes={formes} l={taille.l} h={taille.h} />
      </div>
      {actif && (
        <button type="button" title={formes.length ? 'Modifier le dessin' : 'Annoter la capture'}
          aria-label={formes.length ? 'Modifier le dessin de la capture' : 'Annoter la capture'}
          onClick={e => { e.preventDefault(); e.stopPropagation(); setOuvert(true) }}
          className="absolute top-1.5 grid size-7 cursor-pointer place-items-center rounded-full"
          style={{
            [coin === 'gauche' ? 'left' : 'right']: 6,
            background: 'rgba(20,20,24,0.78)', color: 'white', border: '1px solid rgba(255,255,255,0.25)',
          }}>
          <PenLine size={13} />
        </button>
      )}
      {ouvert && createPortal(<ImageLightbox src={src} annoter onClose={() => setOuvert(false)} />, document.body)}
    </>
  )
}
