'use client'

// Sur une note de cours : leçon précédente, leçon suivante, toute la formation
// (base des cours, étape 1, 30/11/2026). Rien ne s'affiche si la leçon n'est
// pas rapprochée de l'Académie ou si la lecture échoue.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, ListOrdered } from 'lucide-react'
import type { VoisinesCours } from '@/lib/cours-catalogue'

const VIOLET = '#8B5CF6'

export default function CoursVoisines({ leconId, pilule = false }: { leconId: string; pilule?: boolean }) {
  const [v, setV] = useState<VoisinesCours | null>(null)
  useEffect(() => {
    let vivant = true
    setV(null)
    fetch(`/api/cours/voisines?leconId=${encodeURIComponent(leconId)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (vivant && d && typeof d.total === 'number') setV(d as VoisinesCours) })
      .catch(() => {})
    return () => { vivant = false }
  }, [leconId])

  if (!v) return null
  const lien = { color: VIOLET, fontSize: 11, display: 'flex', alignItems: 'center', gap: 2, minWidth: 0, textDecoration: 'none' } as const
  return (
    <div className={pilule ? 'canvas-float-pill' : undefined}
      style={pilule ? { display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6, padding: '6px 12px', maxWidth: 380 } : { display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {v.precedente ? (
          <a href={v.precedente.url} target="_blank" rel="noopener noreferrer" title={v.precedente.titre} style={{ ...lien, flex: 1 }}>
            <ChevronLeft size={13} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.precedente.titre}</span>
          </a>
        ) : <span style={{ flex: 1 }} />}
        <span style={{ fontSize: 10, color: 'var(--node-meta)', flexShrink: 0 }}>{v.rang}/{v.total}</span>
        {v.suivante ? (
          <a href={v.suivante.url} target="_blank" rel="noopener noreferrer" title={v.suivante.titre} style={{ ...lien, flex: 1, justifyContent: 'flex-end' }}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.suivante.titre}</span>
            <ChevronRight size={13} style={{ flexShrink: 0 }} />
          </a>
        ) : <span style={{ flex: 1 }} />}
      </div>
      <Link href={`/cours#f-${v.formationSlug}`} style={{ ...lien, fontWeight: 600 }}>
        <ListOrdered size={12} style={{ flexShrink: 0 }} /> Toute la formation
      </Link>
    </div>
  )
}
