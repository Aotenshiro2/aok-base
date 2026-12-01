// Glossaire, V2 (01/12/2026) : sur la page d'un concept, la carte « Dans le
// glossaire » quand le nom du concept correspond à un terme validé (nom,
// synonyme ou nom anglais). Les pages et les leçons s'ouvrent dans le glossaire,
// filtrées par l'accès du membre.
import Link from 'next/link'
import { BookA } from 'lucide-react'
import type { TermeGlossaire } from '@/lib/glossaire-pur'

export default function CarteGlossaire({ termes }: { termes: TermeGlossaire[] }) {
  if (!termes.length) return null
  return (
    <div className="mt-10">
      <p className="text-[11px] uppercase tracking-wide mb-2" style={{ color: 'var(--node-meta)' }}>
        {termes.length > 1 ? `Dans le glossaire : ${termes.length} sens, selon le contexte` : 'Dans le glossaire'}
      </p>
      <div className="flex flex-col gap-2">
        {termes.map(terme => (
          <div key={terme.id} className="rounded-2xl px-4 py-3" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>{terme.terme}</p>
            <p className="text-[13px] leading-relaxed mt-1" style={{ color: 'var(--node-preview)' }}>{terme.definition}</p>
            <Link href={`/glossaire?t=${terme.id}`} className="text-xs font-semibold inline-flex items-center gap-1 mt-2 hover:underline" style={{ color: '#8B5CF6' }}>
              <BookA size={12} /> {terme.nbPages > 0 ? 'L’explication et les pages du PDF' : 'Voir dans le glossaire'}
            </Link>
          </div>
        ))}
      </div>
    </div>
  )
}
