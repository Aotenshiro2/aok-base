'use client'

// Les séries de backtest d'un concept (07/12/2026, lot 2), juste au-dessus de
// la galerie de la page du concept : ses séries (vignette, nombre de journées,
// unités) et le geste pour en commencer une. Chaque capture d'une série
// rejoint la galerie juste en dessous.

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FlaskConical, Plus } from 'lucide-react'
import { lienSerie, type ResumeSerie } from '@/lib/backtest-pur'
import { SOURCE_SERIE_API, type SourceSerie } from './SerieBacktest'
import { FOCUS } from '@/components/mes-trades/commun'

export default function BacktestsDuConcept({ tagId, series, source = SOURCE_SERIE_API, ouvrir }: {
  tagId: string
  series: ResumeSerie[]
  source?: SourceSerie
  /** Ouvre la série créée ; par défaut, sa page. */
  ouvrir?: (href: string) => void
}) {
  const router = useRouter()
  const [etat, setEtat] = useState<'' | 'envoi' | 'erreur'>('')

  const commencer = async () => {
    setEtat('envoi')
    try {
      const s = await source.creer(tagId)
      const href = lienSerie(tagId, s.id)
      if (ouvrir) ouvrir(href)
      else router.push(href)
    } catch {
      setEtat('erreur')
    }
  }

  return (
    <section className="mb-8" aria-label="Backtest">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <FlaskConical size={16} style={{ color: 'var(--node-title)' }} />
        <h2 className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>Backtest</h2>
        {series.length > 0 && <span className="text-[11px]" style={{ color: 'var(--node-meta)' }}>{series.length}</span>}
        <span className="flex-1" />
        <button type="button" onClick={commencer} disabled={etat === 'envoi'}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] hover:underline disabled:opacity-60 ${FOCUS}`}
          style={{ color: 'var(--trade-bleu)' }}>
          <Plus size={13} /> {series.length ? 'Nouvelle série' : 'Backtester ce concept'}
        </button>
      </div>
      {etat === 'erreur' && <p className="mb-2 text-[12px]" style={{ color: 'var(--trade-rouge)' }}>La série n&apos;a pas pu être créée : réessaie.</p>}

      {series.length === 0 ? (
        <p className="text-[12.5px]" style={{ color: 'var(--node-meta)' }}>
          Une image par journée, un verdict court sous chacune, même les jours sans trade. Les captures rejoignent la galerie juste en dessous.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {series.map(s => (
            <li key={s.id}>
              <Link href={lienSerie(tagId, s.id)} className={`flex items-center gap-3 rounded-xl p-2 hover:brightness-105 ${FOCUS}`}
                style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
                {s.apercu
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={s.apercu} alt="" className="h-12 w-20 shrink-0 rounded-md object-cover" />
                  : <span className="h-12 w-20 shrink-0 rounded-md" style={{ background: 'var(--case-bg)' }} />}
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold" style={{ color: 'var(--node-title)' }}>{s.titre}</span>
                  <span className="block text-[11.5px]" style={{ color: 'var(--node-meta)' }}>
                    {s.jours} journée{s.jours > 1 ? 's' : ''} · {s.unites.join(' puis ')}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
