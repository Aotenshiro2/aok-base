'use client'

import Link from 'next/link'
import { Target } from 'lucide-react'

// « Tes trades notés avec ce concept » (04/12/2026) : les trades où il a coché ce
// concept au moment de les noter. C'est le seul chemin où le concept est relié au
// TRADE et pas seulement à la séance (SPEC §9, lot 3). Aucun chiffre agrégé ici :
// la note, sa phrase, la date. Vide : rien ne s'affiche.

export interface LigneTradeConcept {
  tradeRef: string
  grade: string
  phrase: string
  date: string | null
  noteId: string | null
  noteTitre: string | null
}

const TEINTE: Record<string, string> = { A: '#22c55e', B: '#f59e0b', C: '#ef4444', D: '#991b1b' }
const affiche = (g: string) => g.replace('-', '−')

export default function TradesDuConcept({ trades }: { trades: LigneTradeConcept[] }) {
  if (trades.length === 0) return null
  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-3">
        <Target size={16} style={{ color: 'var(--node-title)' }} />
        <h2 className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>Tes trades notés avec ce concept</h2>
        <span className="text-[11px]" style={{ color: 'var(--node-meta)' }}>{trades.length}</span>
      </div>
      <ul className="space-y-1.5">
        {trades.map(t => {
          const teinte = TEINTE[t.grade[0]] ?? 'var(--node-meta)'
          const contenu = (
            <>
              {/* D : même règle que NoteReader, NoteCard et Où tu butes en sombre (balayage du 04/12). */}
              <span className={`w-8 h-8 rounded-md shrink-0 flex items-center justify-center text-xs font-bold${t.grade[0] === 'D' ? ' text-[#991b1b] dark:text-red-300' : ''}`}
                style={{ color: t.grade[0] === 'D' ? undefined : teinte, border: `1px solid ${teinte}66` }}>
                {affiche(t.grade)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px]" style={{ color: 'var(--node-title)' }}>{t.phrase}</span>
                <span className="block text-[11px] truncate" style={{ color: 'var(--node-meta)' }}>
                  {[t.date, t.noteTitre].filter(Boolean).join(' · ') || 'Trade du broker'}
                </span>
              </span>
            </>
          )
          return (
            <li key={t.tradeRef} className="rounded-lg overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
              <Link href={t.noteId ? `/notes/${t.noteId}` : '/journal'}
                title={t.noteId ? 'Ouvrir la note du trade' : 'Ouvrir Mes trades'}
                className="flex items-center gap-2.5 px-3 py-2 hover:bg-black/5 dark:hover:bg-white/5">
                {contenu}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
