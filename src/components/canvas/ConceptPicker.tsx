'use client'

/* ─────────────────────────────────────────────────────────────────────────────
   Choisir ou créer le concept à poser sur le canvas.

   Ce composant ne fait QUE le choix du tag : il charge la liste, sait en créer
   un nouveau, et rend le tag choisi. Il ne pose PAS le nœud, volontairement,
   parce que les deux canvas n'ont pas le même modèle de propriété de l'état :

   - l'accueil calcule ses nœuds une seule fois et peut donc ajouter le sien
     directement ;
   - le canvas d'une note resynchronise ses nœuds depuis ses props à chaque
     changement, donc un nœud ajouté seulement en local y serait effacé au
     prochain recalcul. Il doit passer par son layout.

   Extrait de NoteMapCanvas au 0.1.7.
   ───────────────────────────────────────────────────────────────────────────── */

import { useCallback, useEffect, useState } from 'react'
import { Hash, BookA } from 'lucide-react'
import { plier, trouverTermes, type TermeIndex } from '@/lib/glossaire-pur'

export type Concept = { id: string; name: string; color: string }

export function ConceptPicker({
  ouvert,
  onFermer,
  onChoisi,
}: {
  ouvert: boolean
  onFermer: () => void
  /** Le canvas décide où et comment poser le nœud. */
  onChoisi: (tag: Concept) => void | Promise<void>
}) {
  const [tags, setTags] = useState<Concept[] | null>(null)
  const [recherche, setRecherche] = useState('')
  // Glossaire, V2 (01/12/2026) : chargé une fois, à la première ouverture ; la
  // saisie qui correspond à un terme validé fait apparaître sa définition, rien
  // n'est ajouté sans un geste du membre.
  const [glossaire, setGlossaire] = useState<TermeIndex[] | null>(null)

  // Chargé une seule fois, à la première ouverture.
  useEffect(() => {
    if (!ouvert || tags !== null) return
    fetch('/api/tags')
      .then(r => (r.ok ? r.json() : []))
      .then(setTags)
      .catch(() => setTags([]))
  }, [ouvert, tags])

  useEffect(() => { if (ouvert) setRecherche('') }, [ouvert])

  useEffect(() => {
    if (!ouvert || glossaire !== null) return
    fetch('/api/glossaire')
      .then(r => (r.ok ? r.json() : []))
      .then(setGlossaire)
      .catch(() => setGlossaire([]))
  }, [ouvert, glossaire])

  const creerEtPoser = useCallback(async () => {
    const name = recherche.trim()
    if (!name) return
    const res = await fetch('/api/tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    if (!res.ok) return
    const tag: Concept = await res.json()
    setTags(prev => (prev ? [...prev.filter(t => t.id !== tag.id), tag] : [tag]))
    await onChoisi(tag)
  }, [recherche, onChoisi])

  if (!ouvert) return null

  const q = recherche.trim().toLowerCase()
  const filtres = (tags ?? []).filter(t => t.name.toLowerCase().includes(q)).slice(0, 12)
  const dejaPresent = (tags ?? []).some(t => t.name.toLowerCase() === q)
  // Un mot à plusieurs sens (« macro ») : tous les sens côte à côte, le membre choisit.
  const sens = q.length >= 2 ? trouverTermes(recherche, glossaire ?? []).slice(0, 3) : []

  return (
    <div
      className="canvas-float-pill"
      style={{
        position: 'absolute', right: 58, top: '50%', transform: 'translateY(-50%)',
        zIndex: 45, width: 230, padding: 8, display: 'flex', flexDirection: 'column', gap: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Hash size={12} style={{ color: 'var(--node-meta)', flexShrink: 0 }} />
        <input
          autoFocus
          value={recherche}
          onChange={e => setRecherche(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape') onFermer() }}
          placeholder="Chercher ou créer un concept…"
          style={{
            flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none',
            fontSize: 12, color: 'var(--node-title)',
          }}
        />
        <button
          onClick={onFermer}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--node-meta)', fontSize: 13, padding: 0 }}
        >×</button>
      </div>

      {sens.length > 1 && (
        <div style={{ fontSize: 10.5, color: 'var(--node-meta)', padding: '0 2px' }}>
          {sens.length} sens selon le contexte : lequel ?
        </div>
      )}
      {sens.map(terme => {
        // Saisie par sigle ou synonyme (« fvg ») : on propose le nom du glossaire, sans l'imposer.
        const autreNom = plier(terme.terme) !== plier(recherche) ? terme.terme : null
        return (
          <div key={terme.id} style={{ padding: '6px 8px', borderRadius: 8, background: 'var(--canvas-bg)', fontSize: 11, lineHeight: 1.45, color: 'var(--node-preview)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600, color: 'var(--node-title)', marginBottom: 2 }}>
              <BookA size={11} style={{ color: '#8B5CF6', flexShrink: 0 }} /> {terme.terme}
            </div>
            <div style={{ display: '-webkit-box', WebkitLineClamp: sens.length > 1 ? 2 : 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{terme.definition}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              <a href={`/glossaire?t=${terme.id}`} target="_blank" rel="noopener noreferrer" style={{ color: '#8B5CF6', fontWeight: 600 }}>
                {terme.nbPages > 0 ? 'Explication et pages' : 'Dans le glossaire'}
              </a>
              {autreNom && (
                <button onClick={() => setRecherche(autreNom)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#8B5CF6', fontSize: 11 }}>
                  {sens.length > 1 ? 'Ce sens-là' : `Écrire « ${autreNom} »`}
                </button>
              )}
            </div>
          </div>
        )
      })}

      <div style={{ maxHeight: 240, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {filtres.map(t => (
          <button
            key={t.id}
            onClick={() => onChoisi(t)}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px',
              borderRadius: 8, border: 'none', cursor: 'pointer', textAlign: 'left',
              background: 'none', color: 'var(--node-title)', fontSize: 12,
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--canvas-bg)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
          >
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: t.color, flexShrink: 0 }} />
            {t.name}
          </button>
        ))}

        {q && !dejaPresent && (
          <button
            onClick={creerEtPoser}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px',
              borderRadius: 8, border: 'none', cursor: 'pointer', textAlign: 'left',
              background: 'var(--tool-active-bg)', color: '#3b82f6', fontSize: 12,
            }}
          >
            <Hash size={11} style={{ flexShrink: 0 }} />
            Créer « {recherche.trim()} »
          </button>
        )}

        {tags === null && (
          <p style={{ fontSize: 11, color: 'var(--node-meta)', textAlign: 'center', padding: 8 }}>Chargement…</p>
        )}
      </div>
    </div>
  )
}
