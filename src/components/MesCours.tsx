'use client'

// « Mes cours » (base des cours, étape 1, 30/11/2026). Une formation = un
// panneau simple (titre, leçons, tes notes, accès) ; le détail s'ouvre au clic :
// sections, leçons, et sous chaque leçon tes notes de cours.
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, GraduationCap, ExternalLink, Search, Check } from 'lucide-react'
import type { FormationCatalogue } from '@/lib/cours-catalogue'

const VIOLET = '#8B5CF6'

function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function duree(s: number | null): string | null {
  if (!s || s <= 0) return null
  const m = Math.round(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`
}

function Formation({ f, ouvertDefaut, filtre }: { f: FormationCatalogue; ouvertDefaut: boolean; filtre: string }) {
  const [ouvert, setOuvert] = useState(ouvertDefaut)
  useEffect(() => { if (ouvertDefaut) setOuvert(true) }, [ouvertDefaut])

  const sections = useMemo(() => {
    if (!filtre) return f.sections
    return f.sections
      .map(s => ({ ...s, lecons: s.lecons.filter(l => norm(l.titre).includes(filtre) || l.notes.some(n => norm(n.titre).includes(filtre))) }))
      .filter(s => s.lecons.length > 0)
  }, [f.sections, filtre])

  return (
    <section id={`f-${f.slug}`} className="rounded-2xl mb-3 overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)', scrollMarginTop: 70 }}>
      <button onClick={() => setOuvert(o => !o)} className="w-full flex items-center gap-3 px-4 py-3 text-left">
        <ChevronDown size={16} style={{ color: 'var(--node-meta)', flexShrink: 0, transform: ouvert ? 'none' : 'rotate(-90deg)', transition: 'transform 0.2s' }} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold" style={{ color: 'var(--node-title)' }}>{f.titre}</span>
          <span className="block text-xs mt-0.5" style={{ color: 'var(--node-meta)' }}>
            {f.nbLecons} leçon{f.nbLecons > 1 ? 's' : ''}
            {f.nbNotes > 0 && <span style={{ color: VIOLET, fontWeight: 600 }}> · {f.nbNotes} note{f.nbNotes > 1 ? 's' : ''} de toi</span>}
          </span>
        </span>
        {f.acces && (
          <span className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 text-[#059669] dark:text-emerald-400" style={{ background: '#10B98120' }}>
            <Check size={12} /> Tu y as accès
          </span>
        )}
      </button>

      {ouvert && (
        <div style={{ borderTop: '1px solid var(--float-border)' }}>
          {sections.map((s, i) => (
            <div key={s.id ?? `sans-${i}`} className="px-4 py-2">
              {s.titre && <div className="text-xs font-semibold uppercase tracking-wide py-1.5" style={{ color: 'var(--node-meta)' }}>{s.titre}</div>}
              <ol className="flex flex-col">
                {s.lecons.map(l => (
                  <li key={l.id} id={`l-${l.id}`} className="py-1.5" style={{ scrollMarginTop: 70 }}>
                    <div className="flex items-start gap-2">
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0 text-sm hover:underline" style={{ color: 'var(--node-title)' }}>
                        {l.titre}
                        <ExternalLink size={11} className="inline ml-1 align-baseline" style={{ color: 'var(--node-meta)' }} />
                      </a>
                      {duree(l.dureeS) && <span className="text-xs flex-shrink-0" style={{ color: 'var(--node-meta)' }}>{duree(l.dureeS)}</span>}
                    </div>
                    {l.notes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {l.notes.map(n => (
                          <Link key={n.id} href={`/notes/${n.id}`} className="text-xs px-2 py-0.5 rounded-full max-w-full truncate" style={{ background: `${VIOLET}18`, color: VIOLET, fontWeight: 600 }}>
                            {n.titre || 'Note sans titre'}
                          </Link>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default function MesCours({ formations, equipe = false }: { formations: FormationCatalogue[]; equipe?: boolean }) {
  const [recherche, setRecherche] = useState('')
  const [hash, setHash] = useState('')
  useEffect(() => { setHash(window.location.hash.replace(/^#f-/, '')) }, [])

  const filtre = norm(recherche.trim())
  const avecNotes = formations.filter(f => f.nbNotes > 0)
  const autres = formations.filter(f => f.nbNotes === 0)
  const visibles = (liste: FormationCatalogue[]) => !filtre ? liste : liste.filter(f =>
    norm(f.titre).includes(filtre) || f.sections.some(s => s.lecons.some(l => norm(l.titre).includes(filtre) || l.notes.some(n => norm(n.titre).includes(filtre)))))

  useEffect(() => {
    if (!hash) return
    const t = setTimeout(() => document.getElementById(`f-${hash}`)?.scrollIntoView({ block: 'start' }), 50)
    return () => clearTimeout(t)
  }, [hash])

  const ouvrir = (f: FormationCatalogue) => !!filtre || f.slug === hash

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="flex items-center gap-2 mb-1">
          <GraduationCap size={20} style={{ color: VIOLET }} />
          <h1 className="text-lg font-semibold" style={{ color: 'var(--node-title)' }}>Mes cours</h1>
        </div>
        <p className="text-sm mb-4" style={{ color: 'var(--node-meta)' }}>
          Les formations de l&apos;Académie, et sous chaque leçon les notes que tu y as prises.
        </p>
        {equipe && (
          <Link href="/cours/liens" className="inline-block text-xs font-semibold px-3 py-1.5 rounded-full mb-4" style={{ background: `${VIOLET}18`, color: VIOLET }}>
            Équipe : valider les liens entre concepts et leçons
          </Link>
        )}

        <label className="flex items-center gap-2 px-3 py-2 rounded-xl mb-5" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
          <Search size={14} style={{ color: 'var(--node-meta)' }} />
          <input value={recherche} onChange={e => setRecherche(e.target.value)} aria-label="Chercher une leçon ou une note" placeholder="Chercher une leçon ou une note"
            className="flex-1 bg-transparent outline-none text-sm" style={{ color: 'var(--node-title)' }} />
        </label>

        {formations.length === 0 && (
          <p className="text-sm" style={{ color: 'var(--node-meta)' }}>Aucune formation publiée pour l&apos;instant.</p>
        )}

        {visibles(avecNotes).length > 0 && (
          <>
            <h2 className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: VIOLET }}>Là où tu as pris des notes</h2>
            {visibles(avecNotes).map(f => <Formation key={f.id} f={f} ouvertDefaut={ouvrir(f)} filtre={filtre} />)}
          </>
        )}

        {visibles(autres).length > 0 && (
          <>
            <h2 className="text-xs font-semibold uppercase tracking-wide mt-6 mb-2" style={{ color: 'var(--node-meta)' }}>
              {avecNotes.length > 0 ? 'Les autres formations' : 'Les formations'}
            </h2>
            {visibles(autres).map(f => <Formation key={f.id} f={f} ouvertDefaut={ouvrir(f)} filtre={filtre} />)}
          </>
        )}
      </div>
    </div>
  )
}
