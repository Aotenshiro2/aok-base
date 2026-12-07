'use client'
/* ─────────────────────────────────────────────────────────────────────────────
   La « Vue concepts » du canvas d'accueil (06/12/2026, choix de Brice sur la
   page des choix : « le plus performant et utile pour l'objectif »).

   On entre par le canvas (décision du 30/11) ; d'un geste, la carte des notes
   laisse place aux concepts du membre, reliés par les notes qu'ils partagent.
   · un clic sur un concept ouvre sa fiche (là où s'accumule ce qu'on relie) ;
   · en bas à gauche, les notes qui relient, à ouvrir sur place (PanneauNote) ;
     survoler un concept montre SES notes ;
   · peu de concepts : un message qui dit quoi faire, jamais un écran vide.

   Lecture seule : un GET (/api/concepts/graphe), aucune écriture. Le dessin
   est celui de /concepts/graphe (GrapheConceptsFlow, calculs de
   graphe-concepts-pur) : rien n'est recopié. Chargé à part (next/dynamic) par
   NoteMapCanvas, seulement quand le membre ouvre la vue.
   ───────────────────────────────────────────────────────────────────────────── */
import { useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { ReactFlowProvider } from '@xyflow/react'
import { FileText, X, ChevronDown, ChevronUp } from 'lucide-react'
import { construireGraphe, peuDeMatiere, vueGraphe, type ConceptBrut } from '@/lib/graphe-concepts-pur'
import { messageVide, notesQuiRelient, type NoteConnue } from '@/lib/graphe-canvas-pur'

const GrapheConceptsFlow = dynamic(() => import('../GrapheConceptsFlow'), {
  ssr: false,
  loading: () => <div style={{ width: '100%', height: '100%' }} />,
})

const PILULE_ACTIVE = { background: 'var(--node-title)', color: 'var(--node-bg)' }
const PILULE = { background: 'var(--node-bg)', border: '1px solid var(--node-border)', color: 'var(--node-title)' }

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur' }
  | { phase: 'pret'; concepts: ConceptBrut[] }

export default function VueConcepts({ notes, isMobile, onOuvrirNote, onRetourCarte }: {
  notes: NoteConnue[]
  isMobile: boolean
  onOuvrirNote: (id: string, titre: string) => void
  onRetourCarte: () => void
}) {
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [essai, setEssai] = useState(0)
  // Le dernier concept survolé reste choisi : on peut descendre jusqu'à ses
  // notes sans que la liste change sous la souris.
  const [choisi, setChoisi] = useState<string | null>(null)
  const [listeOuverte, setListeOuverte] = useState(!isMobile)

  useEffect(() => {
    let vivant = true
    fetch('/api/concepts/graphe', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { concepts?: ConceptBrut[] }) => { if (vivant) setEtat({ phase: 'pret', concepts: Array.isArray(d.concepts) ? d.concepts : [] }) })
      .catch(() => { if (vivant) setEtat({ phase: 'erreur' }) })
    return () => { vivant = false }
  }, [essai])

  const concepts = useMemo(() => (etat.phase === 'pret' ? etat.concepts : []), [etat])
  const graphe = useMemo(() => construireGraphe(concepts), [concepts])
  const vue = useMemo(() => vueGraphe(graphe, null), [graphe])
  const manque = etat.phase === 'pret' ? peuDeMatiere(graphe) : null
  const reliees = useMemo(() => notesQuiRelient(concepts, notes, choisi), [concepts, notes, choisi])
  const nomChoisi = choisi ? graphe.noeuds.find(n => n.id === choisi)?.name ?? null : null
  const surSurvol = useCallback((id: string | null) => { if (id) setChoisi(id) }, [])

  const fond: React.CSSProperties = { position: 'absolute', inset: 0, background: 'var(--canvas-bg)' }

  if (etat.phase !== 'pret') {
    return (
      <div style={{ ...fond, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {etat.phase === 'chargement' ? (
          <p style={{ fontSize: 13, color: 'var(--node-meta)' }} aria-live="polite">Je rassemble tes concepts…</p>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontSize: 13, color: 'var(--node-title)', marginBottom: 12 }}>Tes concepts n&apos;ont pas pu se charger.</p>
            <button type="button" onClick={() => { setEtat({ phase: 'chargement' }); setEssai(e => e + 1) }} className="text-[13px] px-4 py-2 rounded-full" style={PILULE_ACTIVE}>
              Réessayer
            </button>
          </div>
        )}
      </div>
    )
  }

  if (manque) {
    const msg = messageVide(manque, graphe.noeuds.length)
    return (
      <div style={{ ...fond, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '80px 20px 40px', overflowY: 'auto' }}>
        <div className="canvas-float-pill" style={{ maxWidth: 420, width: '100%', padding: '22px 22px 20px', borderRadius: 16, textAlign: 'center' }}>
          <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--node-title)', marginBottom: 8 }}>{msg.titre}</p>
          <p style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--node-meta)', marginBottom: 16 }}>{msg.texte}</p>
          {graphe.noeuds.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 18 }}>
              {graphe.noeuds.slice(0, 8).map(n => (
                <Link key={n.id} href={`/concepts/${n.id}`} className="text-[12px] px-3 py-1.5 rounded-full inline-flex items-center gap-1.5" style={PILULE} title="Ouvrir sa fiche">
                  <span aria-hidden className="inline-block w-2 h-2 rounded-full" style={{ background: n.couleur }} />
                  {n.name} <span style={{ opacity: 0.6 }}>{n.noteCount}</span>
                </Link>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            <Link href="/concepts" className="text-[13px] px-4 py-2 rounded-full" style={PILULE_ACTIVE}>
              Voir ce qui ressort de tes notes
            </Link>
            <button type="button" onClick={onRetourCarte} className="text-[13px] px-4 py-2 rounded-full" style={PILULE}>
              Revenir à la carte
            </button>
          </div>
        </div>
      </div>
    )
  }

  const entete = choisi && nomChoisi ? (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        Tes notes avec « {nomChoisi} » · {reliees.total}
      </span>
      <button type="button" onClick={() => setChoisi(null)} title="Revenir aux notes qui relient" aria-label="Revenir aux notes qui relient"
        style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--node-meta)', padding: 2, display: 'flex' }}>
        <X size={13} />
      </button>
    </div>
  ) : (
    <span>Les notes qui relient tes concepts · {reliees.total}</span>
  )

  return (
    <div style={fond}>
      {/* Sur ordinateur, le graphe se cadre à droite de la liste des notes
          (sinon les ronds de gauche passent dessous). */}
      <div style={{ position: 'absolute', top: 56, right: 0, bottom: 0, left: !isMobile && listeOuverte ? 348 : 0 }}>
        {/* Son propre espace React Flow (07/12/2026, bug signalé en live) :
            sans lui, ce graphe écrivait dans celui de la carte, montée en
            dessous ; il en remplaçait les nœuds puis les effaçait en se
            fermant (carte vide au retour). */}
        <ReactFlowProvider>
          <GrapheConceptsFlow vue={vue} onSurvol={surSurvol} positionControles="bottom-right" zoomMaxCadrage={1.5} />
        </ReactFlowProvider>
      </div>

      {/* Les notes concernées, en bas à gauche comme les notes du Carnet sur la carte. */}
      <div
        className="canvas-float-pill"
        style={{
          position: 'absolute', left: 14, bottom: 16, zIndex: 5,
          width: isMobile ? 'calc(100% - 80px)' : 320, maxWidth: 360,
          borderRadius: 14, padding: '10px 6px 6px', display: 'flex', flexDirection: 'column',
          maxHeight: listeOuverte ? (isMobile ? '42vh' : '48vh') : undefined,
        }}
      >
        <button
          type="button"
          onClick={() => setListeOuverte(o => !o)}
          aria-expanded={listeOuverte}
          style={{ display: 'flex', alignItems: 'center', gap: 6, border: 'none', background: 'none', cursor: 'pointer', padding: '0 8px 6px', textAlign: 'left', color: 'var(--node-title)', fontSize: 12, fontWeight: 600 }}
        >
          <FileText size={13} aria-hidden style={{ color: 'var(--node-meta)', flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{listeOuverte ? 'Notes' : nomChoisi ? `Notes avec « ${nomChoisi} » · ${reliees.total}` : `Notes qui relient · ${reliees.total}`}</span>
          {listeOuverte ? <ChevronDown size={13} aria-hidden /> : <ChevronUp size={13} aria-hidden />}
        </button>
        {listeOuverte && (
          <>
            <div style={{ fontSize: 11, color: 'var(--node-meta)', padding: '0 8px 6px' }}>{entete}</div>
            <div style={{ overflowY: 'auto', minHeight: 0 }}>
              {reliees.lignes.length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--node-meta)', padding: '6px 8px 8px', lineHeight: 1.5 }}>
                  {choisi ? 'Ce concept n’est sur aucune de tes notes de la carte.' : 'Aucune note ne porte encore deux concepts.'}
                </p>
              ) : reliees.lignes.map(l => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onOuvrirNote(l.id, l.titre)}
                  title="Ouvrir la note"
                  className="vue-concepts-note"
                  style={{ display: 'block', width: '100%', textAlign: 'left', border: 'none', background: 'none', cursor: 'pointer', padding: '7px 8px', borderRadius: 8 }}
                >
                  <span style={{ display: 'block', fontSize: 12.5, color: 'var(--node-title)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.titre}</span>
                  <span style={{ display: 'block', fontSize: 11, color: 'var(--node-meta)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {l.concepts.slice(0, 3).map(c => c.name).join(' · ')}{l.concepts.length > 3 ? ` · +${l.concepts.length - 3}` : ''}
                  </span>
                </button>
              ))}
              {reliees.total > reliees.lignes.length && (
                <p style={{ fontSize: 11, color: 'var(--node-meta)', padding: '4px 8px' }}>
                  et {reliees.total - reliees.lignes.length} autre{reliees.total - reliees.lignes.length > 1 ? 's' : ''}
                </p>
              )}
            </div>
            <div style={{ borderTop: '1px solid var(--float-border)', margin: '6px 4px 0', padding: '6px 4px 0', fontSize: 11, color: 'var(--node-meta)', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span>{vue.noeuds.length} concepts · {vue.aretes.length} liens</span>
              <Link href="/concepts/graphe" style={{ color: 'var(--node-meta)', textDecoration: 'underline' }}>Filtrer par catégorie</Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
