'use client'

// Retour de Brice (30/11/2026), « PAS BON, sens du lien : aucun indicateur visuel
// pendant qu'on tire un trait entre deux notes ». Le trait en cours porte donc une
// flèche à son bout (le lien va de la note de départ VERS celle qu'on vise) et
// change de couleur (cf. couleurDuTrait.ts).

import { getBezierPath, type ConnectionLineComponentProps } from '@xyflow/react'
import { couleurDuTrait } from './couleurDuTrait'

export default function LigneDeConnexion({ fromX, fromY, toX, toY, fromPosition, toPosition, connectionStatus }: ConnectionLineComponentProps) {
  const [chemin] = getBezierPath({ sourceX: fromX, sourceY: fromY, sourcePosition: fromPosition, targetX: toX, targetY: toY, targetPosition: toPosition })
  const couleur = couleurDuTrait(connectionStatus)
  const valide = connectionStatus === 'valid'
  const id = `fleche-trait-${couleur.slice(1)}`
  return (
    <g className="ligne-de-connexion" data-statut={connectionStatus ?? 'cherche'}>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={couleur} />
        </marker>
      </defs>
      <path d={chemin} fill="none" stroke={couleur} strokeWidth={valide ? 2.25 : 1.75}
        strokeDasharray={valide ? undefined : '5 4'} markerEnd={`url(#${id})`} />
      <circle cx={fromX} cy={fromY} r={3.5} fill={couleur} />
    </g>
  )
}
