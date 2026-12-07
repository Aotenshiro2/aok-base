'use client'

// « Voir la version du jour » (07/12/2026) : un lien discret sur une note
// modifiée après sa journée. Il ouvre, en lecture seule, la copie figée de la
// note telle qu'elle était, et dessous l'historique des modifications
// suivantes (date et heure de Paris, ce qui a changé). Rien ne s'affiche tant
// que la note n'a pas changé depuis sa journée.
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { extractImageSrc } from '@/lib/utils'
import type { VersionsDeLaNote } from '@/lib/note-versions-serveur'

const texte = (html: string) =>
  html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()

const IMAGES = new Set(['image', 'screenshot'])

const dateDuJour = (jour: string) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${jour}T12:00:00Z`))

export default function VersionDuJour({ noteId, initial }: { noteId: string; initial?: VersionsDeLaNote }) {
  const [v, setV] = useState<VersionsDeLaNote | null>(initial ?? null)
  const [ouvert, setOuvert] = useState(false)

  useEffect(() => {
    if (initial) return
    let actif = true
    fetch(`/api/notes/${encodeURIComponent(noteId)}/versions`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (actif && d) setV(d) })
      .catch(() => {})
    return () => { actif = false }
  }, [noteId, initial])

  useEffect(() => {
    if (!ouvert) return
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    window.addEventListener('keydown', echap)
    return () => window.removeEventListener('keydown', echap)
  }, [ouvert])

  if (!v?.jour || !v.aChange) return null
  const c = v.jour.contenu
  const trades = Array.isArray(c.trades) ? c.trades.length : 0
  const blocs = c.messages.filter(m => m.type !== 'meta')

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="text-[11px] underline underline-offset-2 mb-3 block"
        style={{ color: 'var(--node-meta)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
      >
        Voir la version du jour
      </button>

      {ouvert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Version du jour"
          className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-10 overflow-y-auto"
          style={{ background: 'rgba(0,0,0,0.45)' }}
          onClick={() => setOuvert(false)}
        >
          <div
            className="w-full max-w-2xl rounded-xl p-5 sm:p-6"
            style={{ background: 'var(--float-bg)', border: '1px solid var(--float-border)', boxShadow: 'var(--float-shadow)' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-1">
              <div className="flex-1 min-w-0">
                <p className="text-[11px] uppercase tracking-wide" style={{ color: 'var(--node-meta)' }}>
                  Version du jour, en lecture seule
                </p>
                <h2 className="text-base font-semibold leading-tight mt-1" style={{ color: 'var(--node-title)' }}>{c.titre}</h2>
              </div>
              <button type="button" onClick={() => setOuvert(false)} aria-label="Fermer"
                style={{ color: 'var(--node-meta)', background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}>
                <X size={16} />
              </button>
            </div>
            <p className="text-[11px] mb-4" style={{ color: 'var(--node-meta)' }}>
              La note telle qu&apos;elle était le {dateDuJour(v.jour.jourNote)}
              {trades > 0 ? `, ${trades} trade${trades > 1 ? 's' : ''}` : ''}.
            </p>

            <div className="flex flex-col gap-2 mb-4">
              {c.contenu && <p className="text-sm whitespace-pre-wrap" style={{ color: 'var(--node-preview)' }}>{texte(c.contenu)}</p>}
              {blocs.map((m, i) => {
                if (IMAGES.has(m.type)) {
                  const src = extractImageSrc(m.content)
                  return src
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img key={i} src={src} alt="" className="rounded-md max-h-72 w-auto object-contain" style={{ border: '1px solid var(--float-border)' }} />
                    : null
                }
                const t = texte(m.content)
                return t ? <p key={i} className="text-sm whitespace-pre-wrap" style={{ color: 'var(--node-preview)' }}>{t}</p> : null
              })}
            </div>

            {c.annotations.length > 0 && (
              <div className="mb-4 flex flex-col gap-1">
                {c.annotations.map(a => (
                  <p key={a.id} className="text-[12px]" style={{ color: 'var(--node-preview)' }}>
                    <span className="font-semibold">{a.grade.replace('-', '−')}</span> : « {a.phrase} »
                  </p>
                ))}
              </div>
            )}

            {v.historique.length > 0 && (
              <div className="pt-3" style={{ borderTop: '1px solid var(--float-border)' }}>
                <p className="text-[11px] font-semibold mb-2" style={{ color: 'var(--node-title)' }}>Modifié depuis</p>
                <ul className="flex flex-col gap-2">
                  {v.historique.map((h, i) => (
                    <li key={i} className="text-[12px]" style={{ color: 'var(--node-preview)' }}>
                      <span style={{ color: 'var(--node-meta)' }}>{h.date}</span> · {h.resume.join(', ')}
                      {h.avant.length > 0 && (
                        <details className="mt-0.5">
                          <summary className="cursor-pointer text-[11px]" style={{ color: 'var(--node-meta)' }}>Avant</summary>
                          <ul className="mt-1 pl-3 flex flex-col gap-0.5">
                            {h.avant.map((t, j) => <li key={j} className="text-[11px]" style={{ color: 'var(--node-meta)' }}>{t}</li>)}
                          </ul>
                        </details>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
