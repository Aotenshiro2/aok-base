'use client'

/* Table d'étude, brique C (30/11/2026) : « Mes 1 + 1 = 3 » en tête de la fiche
   d'un concept. Les phrases de l'élève, dans SON ordre (flèches), chacune avec
   ses deux notes d'origine. Modifier sur place, supprimer avec confirmation
   dans la page (jamais la boîte du navigateur). Rien ne s'affiche sans « 3 » : la fiche
   reste sobre. Ordre et validation : lib/concepts/synthese-pur.ts. */

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUp, ArrowDown } from 'lucide-react'
import { LONGUEUR_MAX_SYNTHESE, deplacer, nettoyerSynthese } from '@/lib/concepts/synthese-pur'

export type SyntheseFiche = { id: string; texte: string; notes: { id: string; titre: string; date: string | null }[] }

const AMBRE = '#d97706'

export default function MesSyntheses({ initiales }: { initiales: SyntheseFiche[] }) {
  const [liste, setListe] = useState(initiales)
  const [edition, setEdition] = useState<{ id: string; texte: string } | null>(null)
  const [aSupprimer, setASupprimer] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  if (liste.length === 0) return null

  const bouger = async (id: string, sens: -1 | 1) => {
    const avant = liste
    const ordre = deplacer(avant.map(s => s.id), id, sens)
    if (ordre.every((x, i) => x === avant[i].id)) return
    setListe(ordre.map(x => avant.find(s => s.id === x)!))
    const res = await fetch(`/api/syntheses/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deplacer: sens }),
    }).catch(() => null)
    if (!res?.ok) { setListe(avant); setErreur("L'ordre n'a pas pu s'enregistrer.") }
  }

  const enregistrer = async () => {
    if (!edition) return
    const texte = nettoyerSynthese(edition.texte)
    if (!texte) return
    const res = await fetch(`/api/syntheses/${edition.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texte }),
    }).catch(() => null)
    if (!res?.ok) { setErreur("La modification n'a pas pu s'enregistrer."); return }
    setListe(l => l.map(s => s.id === edition.id ? { ...s, texte } : s))
    setEdition(null)
  }

  const supprimer = async (id: string) => {
    const res = await fetch(`/api/syntheses/${id}`, { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) { setErreur("La suppression n'a pas pu se faire."); return }
    setListe(l => l.filter(s => s.id !== id))
    setASupprimer(null)
  }

  const discret = 'text-[11.5px] hover:underline'

  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-[12px] font-bold" style={{ color: AMBRE }}>1 + 1 = 3</span>
        <h2 className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>Mes 1 + 1 = 3</h2>
        <span className="text-[11px]" style={{ color: 'var(--node-meta)' }}>{liste.length}</span>
      </div>
      <p className="text-[12px] mb-3" style={{ color: 'var(--node-meta)' }}>
        Ce que deux de tes notes donnent ensemble, avec tes mots. Range-les dans l&apos;ordre qui te parle.
      </p>
      {erreur && <p className="text-[12px] mb-2" style={{ color: '#ef4444' }}>{erreur}</p>}
      <ol className="space-y-2">
        {liste.map((s, i) => (
          <li key={s.id} className="flex gap-2.5 rounded-xl px-3 py-2.5" style={{ background: 'var(--node-bg)', border: `1px solid var(--node-border)`, borderLeft: `3px solid ${AMBRE}` }}>
            <div className="flex flex-col gap-1 flex-shrink-0 pt-0.5">
              <button aria-label="Monter" disabled={i === 0} onClick={() => bouger(s.id, -1)} className="disabled:opacity-25" style={{ color: 'var(--node-meta)' }}><ArrowUp size={14} /></button>
              <button aria-label="Descendre" disabled={i === liste.length - 1} onClick={() => bouger(s.id, 1)} className="disabled:opacity-25" style={{ color: 'var(--node-meta)' }}><ArrowDown size={14} /></button>
            </div>
            <div className="flex-1 min-w-0">
              {edition?.id === s.id ? (
                <>
                  <textarea
                    autoFocus value={edition.texte} maxLength={LONGUEUR_MAX_SYNTHESE} rows={3}
                    onChange={e => setEdition({ id: s.id, texte: e.target.value })}
                    className="w-full text-[13.5px] rounded-lg px-2.5 py-2 outline-none"
                    style={{ border: '1px solid var(--node-border)', background: 'var(--canvas-bg)', color: 'var(--node-title)' }}
                  />
                  <div className="flex gap-3 mt-1">
                    <button className={discret} style={{ color: 'var(--node-meta)' }} onClick={() => setEdition(null)}>Annuler</button>
                    <button
                      className="text-[12px] font-semibold px-3 py-1 rounded-lg disabled:opacity-40"
                      style={{ background: AMBRE, color: '#fff' }}
                      disabled={!nettoyerSynthese(edition.texte)}
                      onClick={enregistrer}
                    >Enregistrer</button>
                  </div>
                </>
              ) : (
                <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--node-title)' }}>{s.texte}</p>
              )}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-[11px]" style={{ color: 'var(--node-meta)' }}>
                {s.notes.map((n, j) => (
                  <span key={n.id} className="inline-flex items-center gap-1 min-w-0">
                    {j > 0 && <span>+</span>}
                    <Link href={`/notes/${n.id}`} className="hover:underline truncate max-w-[220px]">{n.titre || 'Sans titre'}</Link>
                    {n.date && <span>({n.date})</span>}
                  </span>
                ))}
                {edition?.id !== s.id && aSupprimer !== s.id && (
                  <span className="ml-auto flex gap-3">
                    <button className={discret} onClick={() => { setEdition({ id: s.id, texte: s.texte }); setASupprimer(null) }}>Modifier</button>
                    <button className={discret} style={{ color: '#ef4444' }} onClick={() => setASupprimer(s.id)}>Supprimer</button>
                  </span>
                )}
              </div>
              {aSupprimer === s.id && (
                <div className="flex items-center gap-3 mt-2 text-[12px]">
                  <span style={{ color: 'var(--node-title)' }}>Supprimer ce 1 + 1 = 3 ?</span>
                  <button className={discret} style={{ color: 'var(--node-meta)' }} onClick={() => setASupprimer(null)}>Annuler</button>
                  <button className={`${discret} font-semibold`} style={{ color: '#ef4444' }} onClick={() => supprimer(s.id)}>Oui, supprimer</button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
