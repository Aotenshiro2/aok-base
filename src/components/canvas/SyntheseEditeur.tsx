'use client'

/* Table d'étude, brique C (30/11/2026) : écrire « ce que ça donne ensemble ».
   Le panneau montre les deux notes reliées (titre, date), le sens du lien, une
   zone de texte (amorce discrète en placeholder) et les concepts où ranger le
   « 3 » : communs aux deux notes d'abord. Texte (10 caractères au moins) et
   concept obligatoires, un seul concept en V1. Aucune IA : la phrase est à
   l'élève. Sert à créer comme à modifier ; la suppression se confirme ici,
   jamais par la boîte du navigateur. Logique pure : lib/concepts/synthese-pur.ts. */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  AMORCE_SYNTHESE, LONGUEUR_MAX_SYNTHESE, LONGUEUR_MIN_SYNTHESE, nettoyerSynthese, type ConceptPropose,
} from '@/lib/concepts/synthese-pur'
import { normaliser } from '@/lib/concepts/suggestions-pur'
import { COULEUR_SYNTHESE } from './SyntheseNode'

export type SyntheseOuverte = {
  /** null = nouveau « 3 ». */
  nodeId: string | null
  /** Les deux notes reliées (ids de note), null si l'une a quitté le canvas. */
  a: string | null
  b: string | null
  sens: string | null
  texte: string
  tagId: string | null
  concept: string | null
  /** Où poser la carte à la création (coordonnées du canvas). */
  position?: { x: number; y: number }
}

export type ResultatCreation = {
  node: { id: string; x: number; y: number; content: string | null; tagId: string | null; label: string | null }
  /** `noteId` = la note d'où part le trait (id de la carte côté React Flow). */
  edges: { id: string; fromId: string; toId: string; noteId: string }[]
  concept: { id: string; name: string }
}

type NoteResumee = { id: string; titre: string; date: string }
type Choix = { cle: string; nom: string; tagId: string | null }

const jour = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })

export function SyntheseEditeur({ canvasId, ouverte, onCree, onModifie, onSupprime, onFermer }: {
  canvasId: string
  ouverte: SyntheseOuverte
  onCree: (r: ResultatCreation) => void
  onModifie: (nodeId: string, v: { texte: string; tagId: string; concept: string }) => void
  onSupprime: (nodeId: string) => void
  onFermer: () => void
}) {
  const [texte, setTexte] = useState(ouverte.texte)
  const [notes, setNotes] = useState<NoteResumee[] | null>(null)
  const [concepts, setConcepts] = useState<ConceptPropose[]>([])
  const [chargement, setChargement] = useState(!!(ouverte.a && ouverte.b))
  const [choix, setChoix] = useState<Choix | null>(
    ouverte.tagId && ouverte.concept ? { cle: normaliser(ouverte.concept), nom: ouverte.concept, tagId: ouverte.tagId } : null,
  )
  const [autre, setAutre] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [confirmerSuppression, setConfirmerSuppression] = useState(false)
  const zone = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { zone.current?.focus() }, [])
  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [onFermer])

  useEffect(() => {
    if (!ouverte.a || !ouverte.b) return
    let vivant = true
    fetch(`/api/canvas/${canvasId}/synthese?a=${encodeURIComponent(ouverte.a)}&b=${encodeURIComponent(ouverte.b)}`)
      .then(r => (r.ok ? r.json() : null))
      .then((d: { notes: NoteResumee[]; concepts: ConceptPropose[] } | null) => {
        if (!vivant || !d) return
        setNotes(d.notes)
        setConcepts(d.concepts)
        // Un concept commun aux deux notes est le choix évident : pré-coché à
        // la création, l'élève peut en changer. Sans concept commun, rien.
        setChoix(c => c ?? (d.concepts.find(x => x.commun) ?? null))
      })
      .finally(() => { if (vivant) setChargement(false) })
    return () => { vivant = false }
  }, [canvasId, ouverte.a, ouverte.b])

  // Le concept déjà posé reste proposé même s'il n'est plus dans les notes.
  const proposes: Choix[] = useMemo(() => {
    const liste: Choix[] = concepts.map(c => ({ cle: c.cle, nom: c.nom, tagId: c.tagId }))
    if (choix && !liste.some(c => c.cle === choix.cle)) liste.unshift(choix)
    return liste
  }, [concepts, choix])
  const communs = new Set(concepts.filter(c => c.commun).map(c => c.cle))

  const propre = nettoyerSynthese(texte)
  const manque = Math.max(0, LONGUEUR_MIN_SYNTHESE - texte.trim().length)
  const pret = !!propre && !!choix && !envoi

  const enregistrer = async () => {
    if (!propre || !choix) return
    setEnvoi(true); setErreur(null)
    const concept = choix.tagId ? { tagId: choix.tagId } : { nom: choix.nom }
    try {
      if (ouverte.nodeId) {
        const res = await fetch(`/api/syntheses/${ouverte.nodeId}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texte: propre, concept }),
        })
        if (!res.ok) throw new Error()
        const node = await res.json()
        onModifie(ouverte.nodeId, { texte: node.content ?? propre, tagId: node.tagId, concept: node.label ?? choix.nom })
      } else {
        const res = await fetch(`/api/canvas/${canvasId}/synthese`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ a: ouverte.a, b: ouverte.b, texte: propre, concept, ...ouverte.position }),
        })
        if (!res.ok) throw new Error()
        onCree(await res.json())
      }
    } catch {
      setErreur("Ça n'a pas pu s'enregistrer. Réessaie dans un instant.")
      setEnvoi(false)
    }
  }

  const supprimer = async () => {
    if (!ouverte.nodeId) return
    setEnvoi(true)
    const res = await fetch(`/api/syntheses/${ouverte.nodeId}`, { method: 'DELETE' })
    if (res.ok) onSupprime(ouverte.nodeId)
    else { setErreur("Ça n'a pas pu se supprimer."); setEnvoi(false); setConfirmerSuppression(false) }
  }

  const choisirAutre = () => {
    const nom = autre.replace(/\s+/g, ' ').trim()
    const cle = normaliser(nom)
    if (cle.length < 2) return
    const connu = proposes.find(c => c.cle === cle)
    setChoix(connu ?? { cle, nom, tagId: null })
    setAutre('')
  }

  const puce = (actif: boolean): CSSProperties => ({
    fontSize: 11.5, padding: '4px 9px', borderRadius: 999, cursor: 'pointer',
    border: `1px solid ${actif ? COULEUR_SYNTHESE : 'var(--node-border)'}`,
    background: actif ? 'rgba(217,119,6,0.12)' : 'var(--node-bg)',
    color: actif ? COULEUR_SYNTHESE : 'var(--node-title)',
  })
  const discret: CSSProperties = { fontSize: 11.5, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--node-meta)' }

  return (
    <div
      className="canvas-float-pill"
      role="dialog"
      aria-label="Ce que ça donne ensemble"
      style={{
        position: 'fixed', zIndex: 70, right: 16, top: 72,
        width: 'min(380px, calc(100vw - 32px))', maxHeight: 'calc(100vh - 96px)', overflowY: 'auto',
        padding: '14px 14px 12px', display: 'flex', flexDirection: 'column', gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: COULEUR_SYNTHESE }}>1 + 1 = 3</span>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--node-title)' }}>Ce que ça donne ensemble</span>
        <button onClick={onFermer} aria-label="Fermer" style={{ ...discret, marginLeft: 'auto', fontSize: 16, lineHeight: 1 }}>×</button>
      </div>

      {/* Les deux notes, et le sens du lien entre elles */}
      {chargement && !notes && <span style={{ fontSize: 11.5, color: 'var(--node-meta)' }}>Chargement…</span>}
      {notes && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {notes.map((n, i) => (
            <div key={n.id}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', padding: '6px 9px', borderRadius: 8, background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--node-title)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.titre || 'Sans titre'}</span>
                <span style={{ fontSize: 11, color: 'var(--node-meta)', flexShrink: 0 }}>{jour(n.date)}</span>
              </div>
              {i === 0 && (
                <div style={{ fontSize: 11, color: 'var(--node-meta)', textAlign: 'center', padding: '2px 0' }}>
                  {ouverte.sens ? <>+ <em>{ouverte.sens}</em></> : '+'}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <textarea
        ref={zone}
        value={texte}
        maxLength={LONGUEUR_MAX_SYNTHESE}
        onChange={e => setTexte(e.target.value)}
        placeholder={AMORCE_SYNTHESE}
        rows={4}
        style={{
          width: '100%', resize: 'vertical', fontSize: 13.5, lineHeight: 1.45, padding: '8px 10px', borderRadius: 8,
          border: '1px solid var(--node-border)', background: 'var(--canvas-bg)', color: 'var(--node-title)', outline: 'none',
        }}
      />
      {texte.length > 0 && manque > 0 && (
        <span style={{ fontSize: 11, color: 'var(--node-meta)', marginTop: -6 }}>Encore quelques mots ({manque} caractère{manque > 1 ? 's' : ''}).</span>
      )}

      {/* Le concept où le ranger : un seul en V1 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontSize: 11.5, color: 'var(--node-meta)' }}>À ranger dans le concept</span>
        {proposes.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {proposes.map(c => (
              <button key={c.cle} style={puce(choix?.cle === c.cle)} onClick={() => setChoix(c)} title={communs.has(c.cle) ? 'Dans les deux notes' : undefined}>
                {c.nom}{communs.has(c.cle) ? ' ·2' : ''}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={e => { e.preventDefault(); choisirAutre() }} style={{ display: 'flex', gap: 5 }}>
          <input
            value={autre} maxLength={60} onChange={e => setAutre(e.target.value)}
            placeholder={proposes.length ? 'un autre concept' : 'nomme le concept'}
            style={{ flex: 1, minWidth: 0, fontSize: 12, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--node-border)', background: 'var(--canvas-bg)', color: 'var(--node-title)', outline: 'none' }}
          />
          <button type="submit" style={{ ...puce(false), borderRadius: 6 }} disabled={normaliser(autre).length < 2}>OK</button>
        </form>
      </div>

      {erreur && <span style={{ fontSize: 11.5, color: '#ef4444' }}>{erreur}</span>}

      {confirmerSuppression ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderTop: '1px solid var(--float-border)', paddingTop: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--node-title)', flex: 1 }}>Supprimer ce 1 + 1 = 3 ?</span>
          <button onClick={() => setConfirmerSuppression(false)} style={discret}>Annuler</button>
          <button onClick={supprimer} disabled={envoi} style={{ ...discret, color: '#ef4444', fontWeight: 600 }}>Oui, supprimer</button>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderTop: '1px solid var(--float-border)', paddingTop: 8 }}>
          {ouverte.nodeId && (
            <button onClick={() => setConfirmerSuppression(true)} style={{ ...discret, color: '#ef4444' }}>Supprimer</button>
          )}
          <button
            onClick={enregistrer} disabled={!pret}
            style={{
              marginLeft: 'auto', fontSize: 12.5, fontWeight: 600, padding: '6px 14px', borderRadius: 8, border: 'none',
              cursor: pret ? 'pointer' : 'default', opacity: pret ? 1 : 0.45, background: COULEUR_SYNTHESE, color: '#fff',
            }}
          >
            {envoi ? '…' : 'Enregistrer'}
          </button>
        </div>
      )}
    </div>
  )
}

/** L'invitation discrète qui suit le choix du sens d'un lien entre deux notes.
 *  Se referme seule, à Échap ou au clic ailleurs : rien n'est imposé. */
export function InvitationSynthese({ x, y, onEcrire, onFermer }: {
  x: number; y: number; onEcrire: () => void; onFermer: () => void
}) {
  const boite = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    const clic = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as globalThis.Node)) onFermer() }
    window.addEventListener('keydown', touche)
    const t = setTimeout(() => window.addEventListener('mousedown', clic), 0)
    const fin = setTimeout(onFermer, 9000)
    return () => {
      window.removeEventListener('keydown', touche); window.removeEventListener('mousedown', clic)
      clearTimeout(t); clearTimeout(fin)
    }
  }, [onFermer])
  const largeur = 250
  const left = Math.max(8, Math.min(x - largeur / 2, (typeof window !== 'undefined' ? window.innerWidth : 1200) - largeur - 8))
  const top = Math.max(8, Math.min(y + 12, (typeof window !== 'undefined' ? window.innerHeight : 800) - 50))
  return (
    <button
      ref={boite}
      className="canvas-float-pill"
      onClick={onEcrire}
      style={{
        position: 'fixed', left, top, width: largeur, zIndex: 60, padding: '7px 10px', cursor: 'pointer',
        fontSize: 12, color: 'var(--node-title)', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 7,
      }}
    >
      <span style={{ fontSize: 11, fontWeight: 700, color: COULEUR_SYNTHESE }}>1 + 1 = 3</span>
      Écrire ce que ça donne ensemble
    </button>
  )
}
