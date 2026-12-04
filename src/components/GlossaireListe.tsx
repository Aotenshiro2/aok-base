'use client'

// Le glossaire (01/12/2026) : « panneaux simples, détail au clic ». Une ligne
// par terme (terme + définition courte), de A à Z, une recherche qui couvre les
// synonymes et le nom anglais. Au clic : l'explication, puis les pages du PDF et
// les leçons, chargées à ce moment-là et filtrées par l'accès du membre.
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Search, ExternalLink, GraduationCap, FileText, ShieldCheck } from 'lucide-react'
import { lettreDe, libellePages, rechercher, type TermeGlossaire } from '@/lib/glossaire-pur'
import type { DetailTerme } from '@/lib/glossaire'

const VIOLET = '#8B5CF6'

function Detail({ id }: { id: string }) {
  const [detail, setDetail] = useState<DetailTerme | null | 'erreur'>(null)
  useEffect(() => {
    let vivant = true
    fetch(`/api/glossaire/${id}`)
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => { if (vivant) setDetail(d) })
      .catch(() => { if (vivant) setDetail('erreur') })
    return () => { vivant = false }
  }, [id])

  if (detail === null) return <p className="text-xs mt-3" style={{ color: 'var(--node-meta)' }}>Chargement des pages et des leçons…</p>
  if (detail === 'erreur') return null
  // Pages regroupées par document : « Maîtrise des Marchés 2026, p. 384 à 387 ».
  const parDoc = new Map<string, { url: string; pages: number[] }>()
  for (const p of detail.pages) {
    const d = parDoc.get(p.document) ?? { url: p.url, pages: [] }
    d.pages.push(p.page)
    parDoc.set(p.document, d)
  }
  if (!parDoc.size && !detail.lecons.length) {
    return detail.horsAcces > 0
      ? <p className="text-xs mt-3" style={{ color: 'var(--node-meta)' }}>Ce terme est expliqué dans une formation que tu n&apos;as pas encore.</p>
      : null
  }
  return (
    <div className="mt-3 space-y-1.5">
      {[...parDoc.entries()].map(([doc, d]) => (
        <a key={doc} href={d.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[13px] hover:underline" style={{ color: VIOLET }}>
          <FileText size={13} className="flex-shrink-0" />
          <span>{doc}, {libellePages(d.pages)}</span>
          <ExternalLink size={10} className="flex-shrink-0" style={{ color: 'var(--node-meta)' }} />
        </a>
      ))}
      {detail.lecons.map(l => (
        l.genre === 'formation' ? (
          <Link key={l.url} href={l.url} className="flex items-center gap-2 text-[13px] hover:underline" style={{ color: VIOLET }}>
            <GraduationCap size={13} className="flex-shrink-0" />
            <span>{l.titre} <span style={{ color: 'var(--node-meta)' }}>· {l.formation}</span></span>
          </Link>
        ) : (
          <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[13px] hover:underline" style={{ color: 'var(--node-title)' }}>
            <GraduationCap size={13} className="flex-shrink-0" style={{ color: VIOLET }} />
            <span>{l.titre} <span style={{ color: 'var(--node-meta)' }}>· {l.formation}</span></span>
            <ExternalLink size={10} className="flex-shrink-0" style={{ color: 'var(--node-meta)' }} />
          </a>
        )
      ))}
    </div>
  )
}

function Ligne({ t, ouvert, basculer }: { t: TermeGlossaire; ouvert: boolean; basculer: () => void }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => { if (ouvert) ref.current?.scrollIntoView({ block: 'nearest' }) }, [ouvert])
  const autres = [...t.synonymes, ...(t.anglais && !t.synonymes.includes(t.anglais) && t.anglais !== t.terme ? [t.anglais] : [])]
  return (
    <section ref={ref} id={`t-${t.id}`} className="rounded-2xl mb-2 overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
      <button onClick={basculer} className="w-full flex items-start gap-3 px-4 py-3 text-left">
        <ChevronDown size={16} className="mt-0.5" style={{ color: 'var(--node-meta)', flexShrink: 0, transform: ouvert ? 'none' : 'rotate(-90deg)', transition: 'transform 0.2s' }} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold" style={{ color: 'var(--node-title)' }}>{t.terme}</span>
          <span className={`block text-[13px] mt-0.5 ${ouvert ? '' : 'line-clamp-2'}`} style={{ color: 'var(--node-preview)' }}>{t.definition}</span>
        </span>
      </button>
      {ouvert && (
        <div className="px-4 pb-4 pl-11">
          {t.explication && <p className="text-[13px] leading-relaxed" style={{ color: 'var(--node-preview)' }}>{t.explication}</p>}
          {autres.length > 0 && (
            <p className="text-xs mt-2" style={{ color: 'var(--node-meta)' }}>Aussi appelé : {autres.join(', ')}</p>
          )}
          <Detail id={t.id} />
        </div>
      )}
    </section>
  )
}

export default function GlossaireListe({ termes, ouvertInitial, equipe }: { termes: TermeGlossaire[]; ouvertInitial: string | null; equipe: boolean }) {
  const [recherche, setRecherche] = useState('')
  const [ouvert, setOuvert] = useState<string | null>(ouvertInitial)
  const visibles = useMemo(() => rechercher(recherche, termes), [recherche, termes])
  const cherche = recherche.trim().length > 0

  // De A à Z : groupes par lettre (seulement sans recherche, la recherche classe par pertinence).
  const groupes = useMemo(() => {
    const m = new Map<string, TermeGlossaire[]>()
    for (const t of visibles) { const l = lettreDe(t.terme); m.set(l, [...(m.get(l) ?? []), t]) }
    return [...m.entries()].sort(([a], [b]) => (a === '#' ? -1 : b === '#' ? 1 : a.localeCompare(b)))
  }, [visibles])

  const ligne = (t: TermeGlossaire) => (
    <Ligne key={t.id} t={t} ouvert={ouvert === t.id} basculer={() => setOuvert(o => (o === t.id ? null : t.id))} />
  )

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <h1 className="text-lg font-semibold mb-1" style={{ color: 'var(--node-title)' }}>Glossaire</h1>
        <p className="text-sm mb-4" style={{ color: 'var(--node-meta)' }}>
          Les termes techniques de l&apos;Académie, avec une petite explication. Ouvre un terme pour voir les pages du PDF et les leçons qui l&apos;expliquent.
        </p>
        {equipe && (
          <Link href="/glossaire/valider" className="text-xs font-semibold inline-flex items-center gap-1 mb-4" style={{ color: VIOLET }}>
            <ShieldCheck size={12} /> Valider les termes proposés
          </Link>
        )}

        <label className="flex items-center gap-2 px-3 py-2 rounded-xl mb-3" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
          <Search size={14} style={{ color: 'var(--node-meta)' }} />
          <input value={recherche} onChange={e => setRecherche(e.target.value)} aria-label="Chercher un terme, un sigle, un nom anglais" placeholder="Chercher un terme, un sigle, un nom anglais"
            className="flex-1 bg-transparent outline-none text-sm" style={{ color: 'var(--node-title)' }} />
        </label>

        {!cherche && groupes.length > 1 && (
          <nav className="flex flex-wrap gap-1 mb-4">
            {groupes.map(([l]) => (
              <a key={l} href={`#l-${l}`} className="text-xs font-semibold w-7 h-7 rounded-full flex items-center justify-center" style={{ background: `${VIOLET}14`, color: VIOLET }}>{l}</a>
            ))}
          </nav>
        )}

        {cherche
          ? visibles.map(ligne)
          : groupes.map(([l, ts]) => (
            <div key={l} id={`l-${l}`} className="mb-4 scroll-mt-4">
              <p className="text-[11px] uppercase tracking-wide mb-2" style={{ color: 'var(--node-meta)' }}>{l}</p>
              {ts.map(ligne)}
            </div>
          ))}
        {visibles.length === 0 && (
          <p className="text-sm" style={{ color: 'var(--node-meta)' }}>
            {termes.length === 0 ? 'Le glossaire est vide pour l’instant.' : 'Aucun terme ne correspond.'}
          </p>
        )}
      </div>
    </div>
  )
}
