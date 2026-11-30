// Sur la page d'un concept : les leçons de l'Académie qui l'enseignent, validées
// par l'équipe (base des cours, étape 3, 30/11/2026). Placée APRÈS ses notes.
// Les formations entières d'abord (lien vers Mes cours), puis les leçons.
import Link from 'next/link'
import { GraduationCap, ExternalLink, ListOrdered } from 'lucide-react'
import type { LeconDuConcept } from '@/lib/cours-liens'

const VIOLET = '#8B5CF6'

export default function CoursDuConcept({ cours }: { cours: LeconDuConcept[] }) {
  if (cours.length === 0) return null
  return (
    <div className="mt-8">
      <div className="flex items-center gap-2 mb-3">
        <GraduationCap size={16} style={{ color: VIOLET }} />
        <h2 className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>Les cours qui l&apos;enseignent</h2>
        <span className="text-[11px]" style={{ color: 'var(--node-meta)' }}>{cours.length}</span>
      </div>
      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
        {cours.map((c, i) => {
          const contenu = (
            <>
              {c.genre === 'formation' && <ListOrdered size={14} style={{ color: VIOLET, flexShrink: 0 }} />}
              <span className="flex-1 min-w-0">
                <span className="block text-[13px] font-semibold truncate" style={{ color: c.genre === 'formation' ? VIOLET : 'var(--node-title)' }}>{c.titre}</span>
                <span className="block text-[11px] truncate" style={{ color: 'var(--node-meta)' }}>{c.formation}</span>
              </span>
              {c.tesNotes > 0 && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: `${VIOLET}18`, color: VIOLET }}>
                  {c.tesNotes} note{c.tesNotes > 1 ? 's' : ''} de toi
                </span>
              )}
              {c.genre === 'lecon' && <ExternalLink size={12} style={{ color: 'var(--node-meta)', flexShrink: 0 }} />}
            </>
          )
          const style = { borderTop: i ? '1px solid var(--float-border)' : 'none' }
          return c.genre === 'formation'
            ? <Link key={c.id} href={c.url} className="flex items-center gap-3 px-4 py-2.5 hover:opacity-80" style={style}>{contenu}</Link>
            : <a key={c.id} href={c.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-2.5 hover:opacity-80" style={style}>{contenu}</a>
        })}
      </div>
    </div>
  )
}
