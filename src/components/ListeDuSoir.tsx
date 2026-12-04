'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ListChecks } from 'lucide-react'
import ImageLightbox from './ImageLightbox'
import PucesConcepts from './PucesConcepts'
import type { ConceptPropose } from '@/lib/trade-concept-pur'
import { LETTRES_DU_SOIR, jourLocal, type LigneDuSoir } from '@/lib/liste-du-soir-pur'

// Liste du soir (choix de Brice du 03/12/2026) : tous les trades du jour encore
// sans note, Carnet et broker, sur une seule liste. Un clic sur A, B ou C ouvre
// la phrase, Entrée enregistre, la ligne s'en va. `essai` : données fictives
// (aperçu local), aucun appel réseau.
// Concepts en jeu (04/12/2026) : sous la phrase, des puces facultatives ;
// cochées, elles partent avec la note (champ `concepts` de /api/annotations).

const TEINTE: Record<string, string> = { A: '#22c55e', B: '#f59e0b', C: '#ef4444' }

function montant(pnl: number, devise: string | null) {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: devise || 'USD', signDisplay: 'always' }).format(pnl)
  } catch {
    return `${pnl > 0 ? '+' : ''}${pnl} ${devise ?? ''}`.trim()
  }
}

function Ligne({ l, onClasse, essai, concepts, disponible }: { l: LigneDuSoir; onClasse: () => void; essai: boolean; concepts: ConceptPropose[] | null; disponible: boolean }) {
  const [lettre, setLettre] = useState<string | null>(null)
  const [selection, setSelection] = useState<string[]>([])
  const [phrase, setPhrase] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [zoom, setZoom] = useState<string | null>(null)
  const champ = useRef<HTMLInputElement>(null)
  useEffect(() => { if (lettre) champ.current?.focus() }, [lettre])

  const valider = async () => {
    if (!lettre || !phrase.trim() || envoi) return
    setEnvoi(true)
    setErreur(null)
    try {
      if (!essai) {
        const r = await fetch('/api/annotations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...(l.noteId ? { noteId: l.noteId } : {}), tradeRef: l.tradeRef, grade: lettre, phrase: phrase.trim(), concepts: selection }),
        })
        if (!r.ok) throw new Error(String(r.status))
      }
      onClasse()
    } catch {
      setErreur('Pas enregistré. Réessaie.')
      setEnvoi(false)
    }
  }

  const heure = new Date(l.instant).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return (
    <li className="rounded-lg px-2.5 py-2" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
      <div className="flex items-center gap-2">
        {l.capture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.capture} alt="" onClick={() => setZoom(l.capture)} className="w-10 h-10 rounded object-cover cursor-zoom-in shrink-0"
            style={{ border: '1px solid var(--node-border)' }} />
        ) : (
          <span className="w-10 h-10 rounded shrink-0 flex items-center justify-center text-[9px] font-semibold uppercase"
            style={{ border: '1px dashed var(--node-border)', color: 'var(--node-meta)' }}>
            {l.origine === 'broker' ? 'broker' : 'sans'}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium truncate" style={{ color: 'var(--node-title)' }}>{l.titre}</div>
          <div className="text-[11px] truncate" style={{ color: 'var(--node-meta)' }}>
            {[heure, l.detail || null].filter(Boolean).join(' · ')}
            {l.pnl !== null && (
              <span className="ml-1.5 font-semibold" style={{ color: l.pnl > 0 ? '#22c55e' : l.pnl < 0 ? '#ef4444' : 'var(--node-meta)' }}>
                {montant(l.pnl, l.devise)}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-1 shrink-0" role="group" aria-label="Note du trade">
          {LETTRES_DU_SOIR.map(g => (
            <button key={g} type="button" onClick={() => setLettre(g)} aria-pressed={lettre === g}
              className="touch-target w-8 h-8 rounded-md text-xs font-bold"
              style={lettre === g
                ? { background: TEINTE[g], color: '#fff', border: `1px solid ${TEINTE[g]}` }
                : { color: TEINTE[g], border: `1px solid ${TEINTE[g]}66` }}>
              {g}
            </button>
          ))}
        </div>
      </div>
      {lettre && (
        <div className="flex gap-1.5 mt-2">
          <input ref={champ} value={phrase} onChange={e => setPhrase(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void valider() } }}
            placeholder={`Pourquoi ${lettre} ? Une phrase, puis Entrée.`}
            className="flex-1 min-w-0 text-xs rounded-md px-2 py-1.5 bg-transparent"
            style={{ border: '1px solid var(--node-border)', color: 'var(--node-title)' }} />
          <button type="button" onClick={() => void valider()} disabled={!phrase.trim() || envoi}
            className="touch-target text-xs px-2.5 rounded-md bg-blue-500 text-white disabled:opacity-40">
            {envoi ? '…' : 'OK'}
          </button>
        </div>
      )}
      {lettre && (
        <div className="mt-1.5">
          <PucesConcepts concepts={concepts} selection={selection} onChange={setSelection} disponible={disponible} />
        </div>
      )}
      {erreur && <p className="text-[11px] text-red-500 mt-1">{erreur}</p>}
      <ImageLightbox src={zoom} onClose={() => setZoom(null)} />
    </li>
  )
}

export default function ListeDuSoir({ jour, essai, conceptsEssai, disponibleEssai }: { jour: string | Date; essai?: LigneDuSoir[]; conceptsEssai?: ConceptPropose[]; disponibleEssai?: boolean }) {
  const router = useRouter()
  const [ouverte, setOuverte] = useState(false)
  const [lignes, setLignes] = useState<LigneDuSoir[] | null>(essai ?? null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [classes, setClasses] = useState(0)
  const [concepts, setConcepts] = useState<ConceptPropose[] | null>(conceptsEssai ?? null)
  // Faux quand la table TradeConcept manque : pas de puces (04/12/2026).
  const [disponible, setDisponible] = useState(disponibleEssai ?? true)

  // Ses concepts, une fois pour toute la liste (facultatif : vide si ça échoue).
  useEffect(() => {
    if (!ouverte || essai || concepts) return
    let actif = true
    fetch('/api/trades/concepts')
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (!actif) return
        setConcepts(Array.isArray(d?.concepts) ? d.concepts : [])
        setDisponible(d?.disponible !== false)
      })
      .catch(() => { if (actif) setConcepts([]) })
    return () => { actif = false }
  }, [ouverte, essai, concepts])

  useEffect(() => {
    if (!ouverte || essai) return
    let actif = true
    const { depuis, jusqu } = jourLocal(new Date(jour).getTime())
    fetch(`/api/trades/du-soir?depuis=${depuis}&jusqu=${jusqu}`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(d => { if (actif) setLignes(Array.isArray(d?.lignes) ? d.lignes : []) })
      .catch(() => { if (actif) setErreur('Impossible de charger les trades du jour. Réessaie dans un instant.') })
    return () => { actif = false }
  }, [ouverte, jour, essai])

  if (!ouverte) {
    return (
      <div className="px-4 pt-3">
        <button type="button" onClick={() => setOuverte(true)}
          className="touch-target w-full flex items-center gap-2 text-left text-xs font-medium rounded-lg px-3 py-2 border border-blue-400/40 text-blue-600 dark:text-blue-400 bg-blue-400/5">
          <ListChecks size={14} /> Noter tous mes trades du jour, Carnet et broker
        </button>
      </div>
    )
  }

  const retirer = (cle: string) => {
    setLignes(ls => (ls ?? []).filter(x => x.cle !== cle))
    setClasses(c => c + 1)
    if (!essai) router.refresh()
  }

  return (
    <div className="px-4 pt-3">
      <div className="rounded-lg border border-blue-400/30 p-2.5">
        <div className="flex items-center gap-1.5 mb-2 text-[11px]">
          <ListChecks size={13} className="text-blue-600 dark:text-blue-400" />
          <span className="font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">Tes trades du jour sans note</span>
          <span className="flex-1" />
          <button type="button" onClick={() => setOuverte(false)} className="touch-target" style={{ color: 'var(--node-meta)' }}>Fermer</button>
        </div>
        {erreur ? <p className="text-xs text-red-500">{erreur}</p>
          : !lignes ? <p className="text-xs" style={{ color: 'var(--node-meta)' }}>Chargement de tes trades…</p>
          : lignes.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--node-title)' }}>
              {classes > 0 ? `${classes} trade${classes > 1 ? 's' : ''} noté${classes > 1 ? 's' : ''}. ` : ''}Tous tes trades du jour ont leur note.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {lignes.map(l => <Ligne key={l.cle} l={l} essai={!!essai} concepts={concepts} disponible={disponible} onClasse={() => retirer(l.cle)} />)}
            </ul>
          )}
      </div>
    </div>
  )
}
