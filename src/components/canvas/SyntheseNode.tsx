'use client'

/* Table d'étude, brique C (30/11/2026) : la carte « 1 + 1 = 3 » sur le canvas.
   La phrase que l'élève a écrite en reliant deux notes, avec le concept où
   elle se range. Un clic l'ouvre pour la modifier (NoteMapCanvas). Carte
   distincte des notes : bordure ambre, en-tête « 1 + 1 = 3 ». */

import React from 'react'
import type { NodeProps } from '@xyflow/react'
import { PoigneesCardinales } from './poignees'

export const COULEUR_SYNTHESE = '#d97706'

export type DonneesSyntheseNode = { texte: string; concept: string | null; tagId: string | null }

export const SyntheseNode = React.memo(function SyntheseNode({ data }: NodeProps) {
  const d = data as DonneesSyntheseNode
  return (
    <div
      className="group"
      title="Ce que ces deux notes t'apportent ensemble : clique pour le modifier"
      style={{
        position: 'relative', width: 260, cursor: 'pointer',
        padding: '9px 12px 10px', borderRadius: 12,
        background: 'var(--node-bg)', border: `1.5px solid ${COULEUR_SYNTHESE}`,
        boxShadow: 'var(--node-shadow)',
      }}
    >
      <PoigneesCardinales couleur={COULEUR_SYNTHESE} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
        <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--node-meta)' }}>Ensemble</span>
        {d.concept && (
          <span style={{
            fontSize: 10.5, marginLeft: 'auto', padding: '1px 7px', borderRadius: 999,
            border: '1px solid var(--node-border)', color: 'var(--node-meta)',
            maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>{d.concept}</span>
        )}
      </div>
      <p style={{
        margin: 0, fontSize: 13, lineHeight: 1.45, color: 'var(--node-title)', whiteSpace: 'pre-wrap',
        display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden',
      }}>{d.texte}</p>
    </div>
  )
})
