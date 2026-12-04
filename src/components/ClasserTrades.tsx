'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import ImageLightbox from './ImageLightbox'
import PucesConcepts from './PucesConcepts'
import { GRADES_CLASSEMENT, type TradeAClasser } from '@/lib/trades-a-classer-pur'
import type { ConceptPropose } from '@/lib/trade-concept-pur'

// « Classer mes trades » : un trade à la fois, sa capture sous les yeux, la note
// de A+ à C− en un clic, puis sa phrase. Même Annotation (tradeRef) que celle du
// Carnet, posée par POST /api/annotations. noteId absent : tous les trades non
// classés du membre, toutes notes confondues (/trades/a-classer).
// Concepts en jeu (04/12/2026) : puces facultatives sous la phrase, envoyées
// avec la note (champ `concepts`). `essai` : données fictives, aucun appel réseau.

const COULEUR: Record<string, string> = {
  A: 'border-green-500/40 text-green-600 dark:text-green-400',
  B: 'border-amber-500/40 text-amber-600 dark:text-amber-400',
  C: 'border-red-500/40 text-red-600 dark:text-red-400',
}
const ACTIF: Record<string, string> = {
  A: 'bg-green-500 text-white border-green-500',
  B: 'bg-amber-500 text-white border-amber-500',
  C: 'bg-red-500 text-white border-red-500',
}
const ISSUE: Record<string, string> = { gain: 'Gain', perte: 'Perte', be: 'BE' }

const affiche = (g: string) => g.replace('-', '−')

export default function ClasserTrades({ noteId, onClasse, essai, premiereLecture }: {
  noteId?: string
  onClasse?: () => void
  essai?: { trades: TradeAClasser[]; concepts: ConceptPropose[]; disponible?: boolean }
  premiereLecture?: Promise<TradeAClasser[] | null>
}) {
  const [file, setFile] = useState<TradeAClasser[] | null>(essai?.trades ?? null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [i, setI] = useState(0)
  const [grade, setGrade] = useState<string | null>(null)
  const [phrase, setPhrase] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [classes, setClasses] = useState(0)
  const [zoom, setZoom] = useState<string | null>(null)
  const [concepts, setConcepts] = useState<ConceptPropose[] | null>(essai?.concepts ?? null)
  const [selection, setSelection] = useState<string[]>([])
  // Faux quand la table TradeConcept manque : pas de puces (04/12/2026).
  const [conceptsDisponibles, setConceptsDisponibles] = useState(essai?.disponible ?? true)
  const champ = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (essai) return
    let actif = true
    // Vue globale : la page serveur (/trades/a-classer) a déjà lu la file, pas d'appel
    // au montage (04/12/2026) ; null = lecture échouée, même message qu'un appel en échec.
    // Promise.resolve : la promesse venue du serveur est un thenable qu'on ne peut pas enchaîner.
    const lue: Promise<TradeAClasser[]> = premiereLecture
      ? Promise.resolve(premiereLecture).then(t => t ?? Promise.reject(new Error('lecture')))
      : fetch(`/api/trades/a-classer${noteId ? `?noteId=${encodeURIComponent(noteId)}` : ''}`)
        .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then(d => (Array.isArray(d?.trades) ? d.trades : []))
    lue
      .then(t => { if (actif) setFile(t) })
      .catch(() => { if (actif) setErreur('Impossible de charger tes trades. Réessaie dans un instant.') })
    return () => { actif = false }
  }, [noteId, essai, premiereLecture])

  // Les concepts proposés pour le trade affiché : ceux de sa note d'abord.
  const noteCourante = file?.[i]?.noteId
  const tradeCourant = file?.[i]?.tradeId
  useEffect(() => {
    if (essai || !noteCourante || !tradeCourant) return
    let actif = true
    fetch(`/api/trades/concepts?noteId=${encodeURIComponent(noteCourante)}&tradeRef=${encodeURIComponent(tradeCourant)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (!actif) return
        setConcepts(Array.isArray(d?.concepts) ? d.concepts : [])
        setSelection(Array.isArray(d?.coches) ? d.coches : [])
        setConceptsDisponibles(d?.disponible !== false)
      })
      .catch(() => { if (actif) setConcepts([]) })
    return () => { actif = false }
  }, [essai, noteCourante, tradeCourant])

  useEffect(() => { if (grade) champ.current?.focus() }, [grade])

  if (erreur) return <p className="text-xs text-red-500 p-3">{erreur}</p>
  if (!file) return <p className="text-xs p-3" style={{ color: 'var(--node-meta)' }}>Chargement de tes trades…</p>

  const t = file[i]
  if (!t) {
    return (
      <div className="p-4 text-center space-y-2">
        <p className="text-sm font-medium" style={{ color: 'var(--node-title)' }}>
          {classes > 0 ? `${classes} trade${classes > 1 ? 's' : ''} classé${classes > 1 ? 's' : ''}. ` : ''}
          {file.length === 0 ? 'Tous tes trades sont classés.' : 'Tu as fait le tour.'}
        </p>
        {noteId && (
          <Link href="/trades/a-classer" className="text-xs underline" style={{ color: 'var(--node-meta)' }}>
            Voir tous mes trades non classés
          </Link>
        )}
      </div>
    )
  }

  const suivant = () => { setI(k => k + 1); setGrade(null); setPhrase(''); setSelection([]) }

  const valider = async () => {
    if (!grade || !phrase.trim() || envoi) return
    setEnvoi(true)
    try {
      if (!essai) {
        const r = await fetch('/api/annotations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ noteId: t.noteId, tradeRef: t.tradeId, grade, phrase: phrase.trim(), concepts: selection }),
        })
        if (!r.ok) throw new Error(String(r.status))
      }
      setClasses(c => c + 1)
      onClasse?.()
      suivant()
    } catch {
      setErreur('La note n\'a pas été enregistrée. Réessaie.')
    } finally {
      setEnvoi(false)
    }
  }

  const prix = [
    t.entree !== null ? `entrée ${t.entree}` : null,
    t.stop !== null ? `stop ${t.stop}` : null,
    t.tp !== null ? `TP ${t.tp}` : null,
  ].filter(Boolean).join(' · ')

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-baseline gap-2 text-xs">
        <span className="font-medium" style={{ color: 'var(--node-title)' }}>
          Trade {t.ordre}{noteId ? '' : ` de « ${t.noteTitle} »`}
        </span>
        <span className="flex-1" />
        <span className="shrink-0 whitespace-nowrap" style={{ color: 'var(--node-meta)' }}>{i + 1} / {file.length}</span>
      </div>

      {t.captures.length > 0 ? (
        <div className="space-y-2">
          {t.captures.map(src => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt={`Capture du trade ${t.ordre}`} onClick={() => setZoom(src)}
              className="w-full rounded-lg cursor-zoom-in" style={{ border: '1px solid var(--node-border)' }} />
          ))}
        </div>
      ) : (
        <p className="text-[11px] italic" style={{ color: 'var(--node-meta)' }}>Pas de capture rattachée à ce trade.</p>
      )}

      <p className="text-[11px]" style={{ color: 'var(--node-meta)' }}>
        {[t.sens === 'achat' ? 'Achat' : t.sens === 'vente' ? 'Vente' : null, t.instrument, prix || null,
          new Date(t.instant).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
          t.outcome ? ISSUE[t.outcome] ?? null : null].filter(Boolean).join(' · ')}
      </p>

      <div className="grid grid-cols-9 gap-1">
        {GRADES_CLASSEMENT.map(g => (
          <button key={g} type="button" onClick={() => setGrade(g)}
            className={`touch-target rounded-md border text-xs font-semibold py-1.5 ${grade === g ? ACTIF[g[0]] : COULEUR[g[0]]}`}>
            {affiche(g)}
          </button>
        ))}
      </div>

      {grade && (
        <textarea ref={champ} value={phrase} onChange={e => setPhrase(e.target.value)} rows={2}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void valider() } }}
          placeholder={`Pourquoi ${affiche(grade)} ? Une phrase.`}
          className="w-full text-sm rounded-md p-2 bg-transparent"
          style={{ border: '1px solid var(--node-border)', color: 'var(--node-title)' }} />
      )}

      {grade && <PucesConcepts concepts={concepts} selection={selection} onChange={setSelection} disponible={conceptsDisponibles} />}

      <div className="flex gap-2">
        <button type="button" onClick={suivant} className="touch-target text-xs px-3 py-1.5 rounded-md"
          style={{ border: '1px solid var(--node-border)', color: 'var(--node-meta)' }}>
          Passer
        </button>
        <span className="flex-1" />
        <button type="button" onClick={() => void valider()} disabled={!grade || !phrase.trim() || envoi}
          className="touch-target text-xs px-3 py-1.5 rounded-md bg-blue-500 text-white disabled:opacity-40">
          {envoi ? 'Enregistrement…' : 'Classer et suivant'}
        </button>
      </div>

      <ImageLightbox src={zoom} onClose={() => setZoom(null)} />
    </div>
  )
}
