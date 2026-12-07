'use client'

// Les devoirs d'une formation, dans son panneau de « Mes cours » (07/12/2026,
// lot 4) : la liste de ses devoirs (titre anglais, traduction, temps remplis)
// et un geste, « Ajouter un devoir » : un titre, puis le devoir s'ouvre.

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { NotebookPen, Plus, X } from 'lucide-react'
import type { DevoirResume, RattachementDevoir } from '@/lib/devoir-pur'
import { SOURCE_DEVOIR_API, type SourceDevoir } from './Devoir'

const VIOLET = '#8B5CF6'

export default function DevoirsFormation({ devoirs, rattachement, source = SOURCE_DEVOIR_API }: {
  devoirs: DevoirResume[]
  rattachement: RattachementDevoir
  source?: SourceDevoir
}) {
  const router = useRouter()
  const [ouvert, setOuvert] = useState(false)
  const [titre, setTitre] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const refTitre = useRef<HTMLInputElement>(null)
  useEffect(() => { if (ouvert) refTitre.current?.focus() }, [ouvert])

  const valider = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!titre.trim() || envoi) return
    setEnvoi(true); setErreur('')
    try {
      const d = await source.creer(titre.trim(), rattachement)
      router.push(`/cours/devoir/${encodeURIComponent(d.id)}`)
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Impossible pour l\'instant.')
      setEnvoi(false)
    }
  }

  return (
    <div className="px-4 pb-3 pt-1" aria-label="Devoirs de la formation">
      {devoirs.length > 0 && (
        <>
          <div className="text-xs font-semibold uppercase tracking-wide py-1.5" style={{ color: 'var(--node-meta)' }}>Tes devoirs</div>
          <ul className="flex flex-col">
            {devoirs.map(d => (
              <li key={d.id} className="py-1.5">
                <Link href={`/cours/devoir/${encodeURIComponent(d.id)}`} className="flex items-start gap-2 text-sm hover:underline" style={{ color: 'var(--node-title)' }}>
                  <NotebookPen size={14} className="mt-0.5 flex-shrink-0" style={{ color: VIOLET }} />
                  <span className="flex-1 min-w-0">
                    <span className="block">{d.titre}</span>
                    {d.titreFr && <span className="block text-xs" style={{ color: 'var(--node-meta)' }}>{d.titreFr}</span>}
                  </span>
                  <span className="text-xs flex-shrink-0" style={{ color: d.remplis === 4 && d.recit ? VIOLET : 'var(--node-meta)', fontWeight: 600 }}>
                    {d.remplis}/4{d.recit ? ' · setup' : ''}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {!ouvert ? (
        <button onClick={() => setOuvert(true)} className="flex items-center gap-1.5 text-xs font-semibold py-1.5" style={{ color: VIOLET }}>
          <Plus size={13} /> Ajouter un devoir
        </button>
      ) : (
        <form onSubmit={valider} className="w-full flex flex-col sm:flex-row gap-2 py-2" aria-label="Ajouter un devoir">
          <input ref={refTitre} value={titre} onChange={e => setTitre(e.target.value)} placeholder="Titre de l'exercice, en anglais (ex. Institutional Order Flow Homework)"
            aria-label="Titre de l'exercice, en anglais" className="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm outline-none bg-transparent"
            style={{ border: '1px solid var(--node-border)', color: 'var(--node-title)' }} />
          <div className="flex gap-2">
            <button type="submit" disabled={!titre.trim() || envoi} className="text-sm font-semibold px-4 py-2 rounded-lg text-white disabled:opacity-50" style={{ background: VIOLET }}>
              Créer
            </button>
            <button type="button" onClick={() => { setOuvert(false); setErreur('') }} aria-label="Fermer" className="px-2 rounded-lg" style={{ color: 'var(--node-meta)' }}>
              <X size={15} />
            </button>
          </div>
          {erreur && <p className="text-xs sm:basis-full" style={{ color: '#DC2626' }}>{erreur}</p>}
        </form>
      )}
    </div>
  )
}
