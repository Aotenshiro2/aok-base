'use client'
/* ─────────────────────────────────────────────────────────────────────────────
   Le dessin du graphe des concepts — 0.2, lot 4 (04/12/2026)

   Chargé en différé par `GrapheConcepts.tsx` : React Flow ne part que vers
   cette page. Lecture seule : rien ne se déplace, rien ne se relie, rien ne
   s'enregistre. On peut seulement zoomer, faire glisser la vue, survoler et
   ouvrir un concept.

   Le trait reprend la forme tranchée le 26/07 (`CanvasEdge.tsx`) : une courbe
   de Bézier, et le cercle qui parcourt le tracé UNIQUEMENT sur les traits du
   rond survolé. Au repos rien ne bouge. Ici la courbe est quadratique et part
   du centre des ronds : `getBezierPath` suppose des poignées orientées (haut,
   bas…), qui n'ont pas de sens sur un rond. La co-occurrence est une
   ASSOCIATION dans la grammaire du trait : neutre et en retrait au repos ; au
   survol, les traits du rond prennent sa couleur.

   ⚠️ Le survol passe par un contexte, PAS par `data` des nœuds. Reconstruire
   les nœuds au survol les fait repasser par la mesure de React Flow (cachés le
   temps d'une image) : un clic qui suivait de près l'entrée de la souris
   tombait sur le fond de carte et le lien ne s'ouvrait pas (essai du 04/12).
   ───────────────────────────────────────────────────────────────────────────── */
import { createContext, useContext, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ReactFlow, Controls, Handle, Position, BaseEdge,
  type Node, type Edge, type NodeProps, type EdgeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { epaisseurArete, simulerForces, voisinsDe, type NoeudGraphe, type VueGraphe } from '@/lib/graphe-concepts-pur'

type DonneesRond = { n: NoeudGraphe; nbLiens: number }
type DonneesTrait = { poids: number }
type NoeudRond = Node<DonneesRond, 'rond'>
type AreteTrait = Edge<DonneesTrait, 'trait'>

type Survol = { id: string | null; voisins: Set<string> | null; couleur: string; poser: (id: string | null) => void }
const SurvolCtx = createContext<Survol>({ id: null, voisins: null, couleur: '', poser: () => {} })

/** Les traits partent du centre du rond : une poignée invisible au milieu. */
const CENTRE: React.CSSProperties = {
  top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
  width: 1, height: 1, minWidth: 0, minHeight: 0, opacity: 0, border: 0, pointerEvents: 'none',
}

function libelle(nom: string): string {
  return nom.length > 22 ? nom.slice(0, 21) + '…' : nom
}

function Rond({ data }: NodeProps<NoeudRond>) {
  const { n, nbLiens } = data
  const survol = useContext(SurvolCtx)
  const etat = !survol.id ? 'repos' : n.id === survol.id ? 'actif' : survol.voisins?.has(n.id) ? 'voisin' : 'estompe'
  const d = n.rayon * 2
  const enAvant = etat === 'actif' || etat === 'voisin'
  return (
    <div style={{ width: d, height: d, position: 'relative', opacity: etat === 'estompe' ? 0.22 : 1, transition: 'opacity 150ms' }}>
      <Handle type="target" position={Position.Top} isConnectable={false} style={CENTRE} />
      <Handle type="source" position={Position.Top} isConnectable={false} style={CENTRE} />
      <Link
        href={`/concepts/${n.id}`}
        aria-label={`${n.name} : ${n.noteCount} note${n.noteCount > 1 ? 's' : ''}, ${n.blockCount} bloc${n.blockCount > 1 ? 's' : ''}, lié à ${nbLiens} concept${nbLiens > 1 ? 's' : ''}. Ouvrir sa fiche.`}
        title={`${n.name} · ${n.noteCount} note${n.noteCount > 1 ? 's' : ''} · ${n.blockCount} bloc${n.blockCount > 1 ? 's' : ''}`}
        onMouseEnter={() => survol.poser(n.id)}
        onMouseLeave={() => survol.poser(null)}
        onFocus={() => survol.poser(n.id)}
        onBlur={() => survol.poser(null)}
        className="nodrag nopan block rounded-full"
        style={{
          // Un nœud ni déplaçable ni sélectionnable reçoit `pointer-events:
          // none` de React Flow : sans ceci, le fond de carte capterait le
          // survol et le clic à la place du rond.
          pointerEvents: 'auto',
          width: d, height: d, background: n.couleur,
          border: '2px solid var(--node-bg)',
          boxShadow: etat === 'actif' ? `0 0 0 3px ${n.couleur}55, var(--node-shadow)` : 'var(--node-shadow)',
        }}
      />
      <span
        aria-hidden
        style={{
          position: 'absolute', top: d + 3, left: '50%', transform: 'translateX(-50%)',
          whiteSpace: 'nowrap', pointerEvents: 'none', lineHeight: 1.2,
          fontSize: n.rayon > 20 ? 12 : 11, fontWeight: enAvant ? 600 : 500,
          color: enAvant ? 'var(--node-title)' : 'var(--node-meta)',
          textShadow: '0 0 3px var(--canvas-bg, transparent), 0 0 3px var(--canvas-bg, transparent)',
        }}
      >
        {etat === 'actif' ? n.name : libelle(n.name)}
      </span>
    </div>
  )
}

function Trait({ id, source, target, sourceX, sourceY, targetX, targetY, data }: EdgeProps<AreteTrait>) {
  const survol = useContext(SurvolCtx)
  const dx = targetX - sourceX, dy = targetY - sourceY
  // Point de contrôle décalé de 12 % de la longueur, perpendiculairement :
  // une courbe douce, toujours du même côté pour un même couple.
  const cx = (sourceX + targetX) / 2 - dy * 0.12
  const cy = (sourceY + targetY) / 2 + dx * 0.12
  const chemin = `M${sourceX},${sourceY} Q${cx},${cy} ${targetX},${targetY}`
  const vif = !!survol.id && (source === survol.id || target === survol.id)
  const estompe = !!survol.id && !vif
  const couleur = vif ? survol.couleur : 'var(--node-meta)'
  return (
    <>
      <BaseEdge
        id={id}
        path={chemin}
        interactionWidth={0}
        style={{
          stroke: couleur,
          strokeWidth: epaisseurArete(data?.poids ?? 1),
          opacity: vif ? 0.85 : estompe ? 0.06 : 0.32,
          transition: 'opacity 150ms',
        }}
      />
      {vif && (
        <circle r={3.5} fill={couleur}>
          <animateMotion dur="2s" repeatCount="indefinite" path={chemin} />
        </circle>
      )}
    </>
  )
}

const typesNoeuds = { rond: Rond }
const typesTraits = { trait: Trait }

export default function GrapheConceptsFlow({ vue, onSurvol, positionControles = 'top-right', zoomMaxCadrage }: {
  vue: VueGraphe
  /** La Vue concepts de l'accueil suit le concept survolé (ses notes). */
  onSurvol?: (id: string | null) => void
  /** Sur l'accueil, l'avatar occupe le coin haut droit. */
  positionControles?: 'top-right' | 'bottom-right'
  /** Zoom maximal du cadrage d'ouverture : avec peu de concepts, le graphe
   *  ne grossit pas jusqu'à des libellés énormes. Sans valeur, inchangé. */
  zoomMaxCadrage?: number
}) {
  const [survolId, setSurvolId] = useState<string | null>(null)

  // Nœuds et traits se calculent une fois par vue (filtre), jamais au survol.
  const { nodes, edges } = useMemo(() => {
    const positions = simulerForces(vue.noeuds, vue.aretes)
    const degres = new Map<string, number>()
    for (const a of vue.aretes) {
      degres.set(a.source, (degres.get(a.source) ?? 0) + 1)
      degres.set(a.target, (degres.get(a.target) ?? 0) + 1)
    }
    const nodes: NoeudRond[] = vue.noeuds.map(n => {
      const p = positions[n.id] ?? { x: 0, y: 0 }
      return {
        id: n.id, type: 'rond' as const,
        position: { x: p.x - n.rayon, y: p.y - n.rayon },
        data: { n, nbLiens: degres.get(n.id) ?? 0 },
        draggable: false, selectable: false, focusable: false, connectable: false,
      }
    })
    const edges: AreteTrait[] = vue.aretes.map(a => ({
      id: a.id, source: a.source, target: a.target, type: 'trait' as const,
      data: { poids: a.poids }, selectable: false, focusable: false,
    }))
    return { nodes, edges }
  }, [vue])

  const survol: Survol = useMemo(() => ({
    id: survolId,
    voisins: survolId ? voisinsDe(vue.aretes, survolId) : null,
    couleur: vue.noeuds.find(n => n.id === survolId)?.couleur ?? '',
    poser: (id: string | null) => { setSurvolId(id); onSurvol?.(id) },
  }), [survolId, vue, onSurvol])

  // Une clé par vue : changer de filtre remonte React Flow, donc recadre
  // (`fitView` ne s'applique qu'au premier rendu).
  const cle = `${vue.noeuds.length}-${vue.aretes.length}-${vue.noeuds[0]?.id ?? ''}`

  return (
    <SurvolCtx.Provider value={survol}>
      <div style={{ position: 'absolute', inset: 0 }} role="region" aria-label="Graphe de tes concepts. Chaque concept est un lien vers sa fiche.">
        <ReactFlow
          key={cle}
          nodes={nodes}
          edges={edges}
          nodeTypes={typesNoeuds}
          edgeTypes={typesTraits}
          fitView
          fitViewOptions={zoomMaxCadrage ? { padding: 0.12, maxZoom: zoomMaxCadrage } : { padding: 0.12 }}
          minZoom={0.2}
          maxZoom={2.5}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          zoomOnDoubleClick={false}
          proOptions={{ hideAttribution: true }}
        >
          {/* En haut à droite : en bas, la barre flottante du shell (Relire, Notes…) les recouvre. */}
          <Controls showInteractive={false} position={positionControles} />
        </ReactFlow>
      </div>
    </SurvolCtx.Provider>
  )
}
