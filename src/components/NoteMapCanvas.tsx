'use client'

import React, { useState, useCallback, useMemo, useRef, useEffect, useTransition } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import {
  ReactFlow,
  Node,
  Edge,
  Connection,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  MiniMap,
  NodeProps,
  OnNodeDrag,
  PanOnScrollMode,
  SelectionMode,
  useViewport,
  Panel,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  Sun, Moon, Map as MapIcon, Grid3x3, ChevronDown, ChevronLeft, ChevronRight,
  BookOpen, Lightbulb, BookMarked, CalendarDays, BarChart2, FileText, RefreshCw,
  Pencil, Star, FolderPlus, Compass, Sunrise, Layers, Eye, EyeOff, Hash,
  MoreHorizontal, History, GraduationCap,
} from 'lucide-react'
import { lireCours, libelleCours, slugsAcademie } from '@/lib/cours-pur'
import { NoteData, CanvasData, MessageData } from '@/types'
import PanneauNote from './PanneauNote'
import { GroupNode, GROUP_COLORS, sortParentsFirst, type GroupHandlers } from './StudyCanvas'
import { canvasEdgeTypes, avecSurvol } from './CanvasEdge'
import { PoigneesCardinales } from './canvas/poignees'
import { poigneesEntre } from './canvas/lienProche'
import { ASSISTANCE_CONNEXION, connexionValide, lienDejaPresent } from './canvas/lienValide'
import { CanvasToolbar, type ActionBarre } from './canvas/CanvasToolbar'
import dynamic from 'next/dynamic'
import { BasculeVue } from './canvas/BasculeVue'
import { rechercheAvecVue, vueDepuisRecherche, type VueAccueil } from '@/lib/graphe-canvas-pur'
import { ConceptNode } from './canvas/ConceptNode'
import { ConceptPicker } from './canvas/ConceptPicker'
import { RappelsTiroir } from './canvas/RappelsTiroir'
import { SensDuLienChoix, type SensOuvert } from './canvas/SensDuLienChoix'
import { demanderSensALaCreation, habillageLibelle } from './canvas/sensDuLien'
import { SyntheseNode, type DonneesSyntheseNode } from './canvas/SyntheseNode'
import { SyntheseEditeur, InvitationSynthese, type SyntheseOuverte, type ResultatCreation } from './canvas/SyntheseEditeur'
import { KIND_SYNTHESE, positionSynthese } from '@/lib/concepts/synthese-pur'
import SupportBubble from './SupportBubble'
import CoursVoisines from './CoursVoisines'
import UserMenu from './UserMenu'
import CaptureBar from '@/components/CaptureBar'
import ImageLightbox from '@/components/ImageLightbox'
import { stripHtml, formatRelativeTime, extractImageSrc } from '@/lib/utils'
import { useTheme } from '@/contexts/ThemeContext'
import { useShowMeta } from '@/hooks/useShowMeta'
import { useIsMobile } from '@/hooks/useIsMobile'
import { renderWikilinks } from '@/lib/wikilinks'
import { sanitizeHtml } from '@/lib/sanitize'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'

// ─── Tool type ────────────────────────────────────────────────────────────────

type Tool = 'select' | 'connect' | 'pan'

// La Vue concepts (06/12/2026) : son code ne part que quand le membre l'ouvre.
const VueConcepts = dynamic(() => import('./canvas/VueConcepts'), { ssr: false, loading: () => null })

// ─── Modes ────────────────────────────────────────────────────────────────────

// Le menu dépliant = les ESPACES (pour garder l'écran épuré). Les actions rapides du
// flux (Relire, Notes, Guide) vivent en bas-droite, pas ici.
const MODES = [
  { label: 'Étudier mes notes',     href: '/',          Icon: BookOpen,   match: (p: string) => p === '/' || p.startsWith('/study') || p.startsWith('/notes') },
  { label: 'Observer les concepts', href: '/concepts',  Icon: Lightbulb,  match: (p: string) => p === '/concepts' },
  { label: 'Mes cours',             href: '/cours',     Icon: GraduationCap, match: (p: string) => p.startsWith('/cours') },
  { label: 'Analyser mes données',  href: '/analytics', Icon: BarChart2,  match: (p: string) => p === '/analytics' || p === '/imports' },
  { label: 'Pattern Maps',          href: '/patterns',  Icon: Compass,    match: (p: string) => p === '/patterns' },
  { label: 'Carte A/B/C-game',      href: '/game',      Icon: Layers,     match: (p: string) => p === '/game' },
  { label: 'Rituel de séance',      href: '/session',   Icon: Sunrise,    match: (p: string) => p === '/session' },
  { label: 'Documenter mes trades', href: '/journal',   Icon: BookMarked, match: (p: string) => p === '/journal' },
  { label: 'Journal du jour',       href: '/journal/jour', Icon: CalendarDays, match: (p: string) => p.startsWith('/journal/jour') },
]

// ─── Source badge ─────────────────────────────────────────────────────────────

function getSourceBadge(sourceUrl?: string | null): { label: string; color: string } | null {
  if (!sourceUrl) return null
  if (sourceUrl.includes('tradingview')) return { label: 'TradingView', color: '#26A69A' }
  if (sourceUrl.includes('topstep'))     return { label: 'TopStep',     color: '#4285F4' }
  if (sourceUrl.includes('youtube'))     return { label: 'YouTube',     color: '#EF4444' }
  if (sourceUrl.includes('skool'))       return { label: 'Skool',       color: '#6366F1' }
  if (sourceUrl.includes('simplefx') || sourceUrl.includes('trade')) return { label: 'Trading', color: '#F59E0B' }
  return null
}

// ─── Note de cours (30/11/2026) ───────────────────────────────────────────────
// Une note prise sur une leçon (cours envoyé par le Carnet, ou page de leçon de
// l'Académie par l'une de ses deux portes) se voit sur la carte et le panneau :
// elle se lit avec une autre grille.

const COULEUR_COURS = '#8B5CF6'

function coursDeNote(note: NoteData): { libelle: string | null; leconId?: string } | null {
  const c = lireCours(note.cours)
  if (c) return { libelle: libelleCours(c), leconId: c.leconId }
  if (note.sourceUrl && slugsAcademie(note.sourceUrl)) return { libelle: null }
  return null
}

function BadgeCours() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 100, background: `${COULEUR_COURS}20`, color: COULEUR_COURS }}>
      <GraduationCap size={10} /> Cours
    </span>
  )
}

// ─── Note card node ───────────────────────────────────────────────────────────

const NoteMapNode = React.memo(function NoteMapNode({ id, data }: NodeProps) {
  const router = useRouter()
  const { setNodes } = useReactFlow()
  const { note, dbNodeId, canvasId } = data as { note: NoteData; dbNodeId?: string; canvasId?: string }
  const [hovered, setHovered] = useState(false)

  const handleRemove = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!dbNodeId || !canvasId) return
    await fetch(`/api/canvas/${canvasId}/nodes/${dbNodeId}`, { method: 'DELETE' })
    setNodes(nds => nds.filter(n => n.id !== id))
  }, [id, dbNodeId, canvasId, setNodes])

  const preview = useMemo(() => {
    const text = stripHtml(note.content || '')
    return text.slice(0, 110).trim()
  }, [note.content])

  const relativeDate = useMemo(
    () => formatRelativeTime(new Date(note.lastModifiedAt)),
    [note.lastModifiedAt]
  )

  const badge = useMemo(() => getSourceBadge(note.sourceUrl), [note.sourceUrl])
  const cours = useMemo(() => coursDeNote(note), [note])

  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <div
          className="note-map-card group"
          style={{ position: 'relative' }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          {/* Liseré violet : note de cours, repérable d'un coup d'œil sur le canvas */}
          {cours && (
            <span aria-hidden style={{ position: 'absolute', left: 0, top: 10, bottom: 10, width: 3, borderRadius: 3, background: COULEUR_COURS }} />
          )}
          {/* Remove from canvas button */}
          {dbNodeId && hovered && (
            <button
              onClick={handleRemove}
              title="Retirer du canvas"
              style={{
                position: 'absolute', top: 6, right: 6, zIndex: 10,
                width: 18, height: 18, borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'rgba(239,68,68,0.85)', border: 'none',
                cursor: 'pointer', color: '#fff', fontSize: 13, lineHeight: 1,
                padding: 0,
              }}
            >×</button>
          )}
          {/* Handles nommes : leur id est persiste dans
              CanvasEdge.fromHandle/toHandle, donc le trait repart du bon cote au
              rechargement. Depuis 0.1.7 il y en a huit (source + cible sur
              chaque cote) — voir canvas/poignees.tsx. */}
          <PoigneesCardinales />

          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '14px 14px 8px', flexShrink: 0 }}>
            {note.favicon
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={note.favicon} alt="" style={{ width: 16, height: 16, borderRadius: 3, flexShrink: 0, marginTop: 2 }} />
              : <div style={{ width: 16, height: 16, borderRadius: 3, background: 'var(--node-border)', flexShrink: 0, marginTop: 2 }} />
            }
            <TooltipProvider delay={700}>
              <Tooltip>
                <TooltipTrigger render={<span style={{
                  fontSize: 13, fontWeight: 600, color: 'var(--node-title)', lineHeight: '1.3',
                  flex: 1, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                }} />}>
                  {note.title}
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  <p className="text-xs font-medium">{note.title}</p>
                  {note.sourceUrl && <p className="text-[10px] opacity-60 truncate mt-0.5">{note.sourceUrl}</p>}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          {cours?.libelle && (
            <p style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '0 14px 6px', fontSize: 10, fontWeight: 500, color: COULEUR_COURS, minWidth: 0 }}>
              <GraduationCap size={11} style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{cours.libelle}</span>
            </p>
          )}

          {/* Body — aperçu compact (le double-clic OUVRE la note, il ne déplie plus) */}
          {preview && (
            <p style={{
              padding: '0 14px', fontSize: 11, color: 'var(--node-preview)',
              lineHeight: '1.6', flex: 1,
              display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}>{preview}</p>
          )}

          {/* Footer */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', marginTop: 'auto', borderTop: '1px solid var(--node-border)', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {cours ? <BadgeCours /> : badge && (
                <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 100, background: `${badge.color}20`, color: badge.color }}>
                  {badge.label}
                </span>
              )}
              <span style={{ fontSize: 10, color: 'var(--node-meta)' }}>{relativeDate}</span>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); router.push(`/notes/${note.id}`) }}
              title="Ouvrir la note (ou double-clic sur la carte)"
              style={{
                fontSize: 10, color: 'var(--node-meta)', background: 'none',
                border: '1px solid transparent', borderRadius: 6, padding: '2px 6px',
                cursor: 'pointer',
              }}
              onMouseEnter={e => { e.currentTarget.style.color = '#3b82f6'; e.currentTarget.style.borderColor = 'rgba(59,130,246,0.35)' }}
              onMouseLeave={e => { e.currentTarget.style.color = 'var(--node-meta)'; e.currentTarget.style.borderColor = 'transparent' }}
            >
              ↗ ouvrir
            </button>
          </div>
        </div>
      </ContextMenuTrigger>

      <ContextMenuContent className="w-48">
        <ContextMenuItem onClick={() => router.push(`/notes/${note.id}`)}>↗ Ouvrir la note</ContextMenuItem>
        {note.sourceUrl && (
          <ContextMenuItem onClick={() => window.open(note.sourceUrl!, '_blank')}>🔗 Source originale</ContextMenuItem>
        )}
        <ContextMenuSeparator />
        <ContextMenuItem onClick={() => navigator.clipboard.writeText(note.title)}>Copier le titre</ContextMenuItem>
        {note.sourceUrl && (
          <ContextMenuItem onClick={() => navigator.clipboard.writeText(note.sourceUrl!)}>Copier le lien</ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  )
})

// 0.1.6 — Nœud-CONCEPT : un tag incarné sur le canvas. Relier une note à ce
// nœud (outil crayon) = la note porte le concept (NoteTag, côté serveur).
// C'est la multi-appartenance : une note peut tirer des liens vers N concepts.
// 0.1.6 — Nœud-CONCEPT : un tag incarné sur le canvas. Extrait au 0.1.7 dans
// `canvas/ConceptNode.tsx` pour servir aussi au canvas d'une note.
const nodeTypes = { noteMap: NoteMapNode, group: GroupNode, concept: ConceptNode, synthese: SyntheseNode }
const GROUP_COLOR_KEYS = Object.keys(GROUP_COLORS)

// Ce que la carte d'une note affiche (titre, aperçu, date, favicon, badge de
// source) : identique = la carte garde son objet après une actualisation.
function memeNote(a: NoteData, b: NoteData): boolean {
  return a.title === b.title && a.content === b.content && a.favicon === b.favicon && a.sourceUrl === b.sourceUrl
    && new Date(a.lastModifiedAt).getTime() === new Date(b.lastModifiedAt).getTime()
}

function autoPosition(index: number): { x: number; y: number } {
  const cols = 4
  const colW = 310
  const rowH = 210
  return { x: (index % cols) * colW + 60, y: Math.floor(index / cols) * rowH + 60 }
}

// ─── Avatar bubble (Google-style) ────────────────────────────────────────────

// Le menu du compte est partagé avec les autres écrans (UserMenu) : Guide,
// Versions et Aide et idées y vivent depuis le 30/11/2026.
function AvatarBubble({ user }: { user: { email: string; name: string; avatarUrl?: string } }) {
  return <UserMenu user={user} />
}

// ─── Notes bubble (style Stitch "Agent log") ─────────────────────────────────

interface NotesBubbleProps {
  notes: NoteData[]
  pinnedNoteIds: Set<string>
  onFocus: (noteId: string) => void
  onPreview: (noteId: string) => void
  dropCounter: number
  isMobile?: boolean
}

function NotesBubble({ notes, pinnedNoteIds, onFocus, onPreview, dropCounter, isMobile }: NotesBubbleProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (dropCounter > 0) setOpen(false)
  }, [dropCounter])

  const filtered = useMemo(
    () => notes.filter(n => n.title.toLowerCase().includes(search.toLowerCase())),
    [notes, search]
  )

  const pillStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 6,
    padding: isMobile ? '9px 14px' : '5px 12px', cursor: 'pointer', border: 'none',
    color: 'var(--node-title)', fontSize: 12, fontWeight: 500, textDecoration: 'none',
  }

  // Au téléphone, la bulle superposait une liste de 280 px à un écran déjà bien
  // occupé (capture bar, outils, actions). On envoie plutôt vers `/notes`, qui
  // est déjà la liste plein écran — une surcouche en moins, pas une de plus
  // (retour Brice, 25/07/2026).
  if (isMobile) {
    return (
      <Link href="/notes" className="canvas-float-pill" style={pillStyle}>
        <FileText size={13} style={{ color: 'var(--node-meta)' }} />
        <span>Notes · {notes.length}</span>
        <span style={{ color: 'var(--node-meta)', fontSize: 11 }}>→</span>
      </Link>
    )
  }

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="canvas-float-pill"
        style={pillStyle}
      >
        <FileText size={13} style={{ color: 'var(--node-meta)' }} />
        <span>Notes · {notes.length}</span>
        <span style={{ color: 'var(--node-meta)', fontSize: 11 }}>→</span>
      </button>

      {open && (
        <>
          <div
            className="canvas-float-pill"
            style={{
              position: 'absolute', bottom: 42, left: 0, zIndex: 50,
              width: 280, maxHeight: 200, display: 'flex', flexDirection: 'column',
              overflow: 'hidden', padding: 0,
            }}
          >
            <div style={{ padding: '10px 12px 8px', borderBottom: '1px solid var(--float-border)', flexShrink: 0 }}>
              <input
                type="text" placeholder="Rechercher..."
                value={search} onChange={e => setSearch(e.target.value)}
                autoFocus
                style={{
                  width: '100%', background: 'var(--canvas-bg)',
                  border: '1px solid var(--node-border)', borderRadius: 7,
                  padding: '5px 10px', fontSize: 12,
                  color: 'var(--node-title)', outline: 'none',
                }}
              />
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0' }}>
              {filtered.map(note => {
                const isPinned = pinnedNoteIds.has(note.id)
                return (
                <div
                  key={note.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('noteId', note.id)
                    e.dataTransfer.effectAllowed = 'copy'
                  }}
                  style={{ position: 'relative' }}
                >
                  <button
                    onClick={() => { onFocus(note.id); onPreview(note.id); setOpen(false) }}
                    style={{
                      width: '100%', textAlign: 'left', padding: '7px 12px',
                      background: 'none', border: 'none', cursor: 'grab',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--canvas-bg)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {note.favicon
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={note.favicon} alt="" style={{ width: 14, height: 14, borderRadius: 3, flexShrink: 0 }} />
                        : <div style={{ width: 14, height: 14, borderRadius: 3, background: 'var(--node-border)', flexShrink: 0 }} />
                      }
                      <span style={{ fontSize: 12, color: 'var(--node-preview)', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', flex: 1 }}>
                        {note.title}
                      </span>
                      {isPinned && (
                        <span style={{ fontSize: 9, color: '#3b82f6', flexShrink: 0 }}>●</span>
                      )}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--node-meta)', marginTop: 2, paddingLeft: 22 }}>
                      {formatRelativeTime(new Date(note.lastModifiedAt))}
                    </div>
                  </button>
                </div>
                )
              })}
              {filtered.length === 0 && (
                <p style={{ fontSize: 12, color: 'var(--node-meta)', textAlign: 'center', paddingTop: 20 }}>Aucune note</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// ─── Note content renderer (messages-first, content fallback) ────────────────

const IMAGE_TYPES = new Set(['image', 'screenshot', 'capture'])

function NoteContentRenderer({ note, className, onImageClick, showMeta = false }: { note: NoteData; className: string; onImageClick?: (src: string) => void; showMeta?: boolean }) {
  // Délégation : images → lightbox, pastilles [[concept]] → /concepts
  const handleClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    if (onImageClick && target instanceof HTMLImageElement && target.src) { onImageClick(target.src); return }
    if (target.classList.contains('wikilink')) window.location.assign('/concepts')
  }
  if (note.messages && note.messages.length > 0) {
    return (
      <div className={className} onClick={handleClick}>
        {note.messages.map(msg => {
          // Bloc 'meta' (date/titre/URL de capture) : masqué par défaut, jamais du contenu
          if (msg.type === 'meta') {
            return showMeta ? (
              <p key={msg.id} style={{ fontSize: 10, fontStyle: 'italic', color: 'var(--node-meta)', opacity: 0.7, margin: '4px 0', wordBreak: 'break-all' }}>
                {msg.content}
              </p>
            ) : null
          }
          return IMAGE_TYPES.has(msg.type)
            ? <img key={msg.id} src={extractImageSrc(msg.content) ?? msg.content} alt="" style={{ maxWidth: '100%', borderRadius: 6, margin: '6px 0', display: 'block', cursor: onImageClick ? 'zoom-in' : undefined }} />
            : <div key={msg.id} dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderWikilinks(msg.content)) }} />
        })}
      </div>
    )
  }
  return <div className={className} onClick={handleClick} dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderWikilinks(note.content || '<p>Aucun contenu</p>')) }} />
}

// ─── Note preview panel (left overlay) ───────────────────────────────────────

interface NotePreviewPanelProps {
  note: NoteData | undefined
  refreshTrigger: number
}

function NotePreviewPanel({ note, refreshTrigger }: NotePreviewPanelProps) {
  const [fetchedMessages, setFetchedMessages] = useState<MessageData[] | null>(null)
  const [zoomSrc, setZoomSrc] = useState<string | null>(null)
  const [showMeta, toggleShowMeta] = useShowMeta()

  useEffect(() => {
    if (!note) { setFetchedMessages(null); return }
    fetch(`/api/notes/${note.id}/messages`)
      .then(r => r.ok ? r.json() : null)
      .then(setFetchedMessages)
      .catch(() => setFetchedMessages(null))
  }, [note?.id, refreshTrigger])

  if (!note) return null
  const displayNote: NoteData = fetchedMessages ? { ...note, messages: fetchedMessages } : note
  const badge = getSourceBadge(note.sourceUrl)
  const cours = coursDeNote(note)

  return (
    <div
      className="canvas-float-pill"
      style={{
        position: 'absolute', left: 14, top: 56, bottom: 270, zIndex: 30,
        width: 300, display: 'flex', flexDirection: 'column',
        overflow: 'hidden', padding: 0,
      }}
    >
      {/* Header */}
      <div style={{ padding: '14px 14px 10px', borderBottom: '1px solid var(--float-border)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {note.favicon
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={note.favicon} alt="" style={{ width: 16, height: 16, borderRadius: 3, flexShrink: 0 }} />
            : <div style={{ width: 16, height: 16, borderRadius: 3, background: 'var(--node-border)', flexShrink: 0 }} />
          }
          <span style={{
            fontSize: 13, fontWeight: 600, color: 'var(--node-title)', overflow: 'hidden',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          }}>
            {note.title}
          </span>
        </div>
        {cours && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, marginTop: 8, padding: '6px 8px', borderRadius: 8, background: `${COULEUR_COURS}14`, color: COULEUR_COURS, fontSize: 11, lineHeight: 1.35 }}>
            <GraduationCap size={13} style={{ flexShrink: 0, marginTop: 1 }} />
            <span><strong style={{ fontWeight: 600 }}>Note de cours</strong>{cours.libelle ? ` · ${cours.libelle}` : ''}</span>
          </div>
        )}
        {cours?.leconId && <CoursVoisines leconId={cours.leconId} />}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          {!cours && badge && (
            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 100, background: `${badge.color}20`, color: badge.color }}>
              {badge.label}
            </span>
          )}
          <span style={{ fontSize: 10, color: 'var(--node-meta)' }}>
            {formatRelativeTime(new Date(note.lastModifiedAt))}
          </span>
          <span style={{ flex: 1 }} />
          <button
            onClick={toggleShowMeta}
            title={showMeta ? 'Masquer les métadonnées de capture' : 'Afficher les métadonnées de capture (date, page, URL)'}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 22, height: 22, borderRadius: 6, cursor: 'pointer', padding: 0,
              background: showMeta ? 'rgba(59,130,246,0.12)' : 'none',
              border: showMeta ? '1px solid rgba(59,130,246,0.35)' : '1px solid transparent',
              color: showMeta ? '#3b82f6' : 'var(--node-meta)',
            }}
          >
            {showMeta ? <Eye size={12} /> : <EyeOff size={12} />}
          </button>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px' }}>
        <NoteContentRenderer note={displayNote} className="note-preview-content" onImageClick={setZoomSrc} showMeta={showMeta} />
      </div>
      <ImageLightbox src={zoomSrc} onClose={() => setZoomSrc(null)} />

      {/* Footer */}
      {note.sourceUrl && (
        <div style={{ padding: '8px 14px', borderTop: '1px solid var(--float-border)', flexShrink: 0 }}>
          <a
            href={note.sourceUrl} target="_blank" rel="noreferrer"
            style={{ fontSize: 11, color: '#3b82f6', textDecoration: 'none', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', display: 'block' }}
          >
            ↗ {note.sourceUrl}
          </a>
        </div>
      )}
    </div>
  )
}

// ─── Right toolbar ────────────────────────────────────────────────────────────

interface RightToolbarProps {
  activeTool: Tool
  setActiveTool: (t: Tool) => void
  isFav: boolean
  onToggleFav: () => void
  onAddConcept?: () => void
  onNewGroup?: (e: React.MouseEvent) => void
  onRefresh: () => void
  refreshing: boolean
}

function RightToolbar({ activeTool, setActiveTool, isFav, onToggleFav, onAddConcept, onNewGroup, onRefresh, refreshing }: RightToolbarProps) {
  const actions: ActionBarre[] = []
  if (onAddConcept) {
    actions.push({
      id: 'concept',
      Icon: Hash,
      label: 'Poser un concept sur le canvas — relie-lui des notes avec le crayon (E)',
      onClick: onAddConcept,
    })
  }
  if (onNewGroup) {
    actions.push({
      id: 'groupe',
      Icon: FolderPlus,
      label: 'Nouveau groupe — une zone nommée, puis glisse des cartes dedans',
      onClick: onNewGroup,
    })
  }

  return (
    <CanvasToolbar
      outil={activeTool}
      setOutil={setActiveTool}
      outils={[
        { id: 'select', label: 'Sélectionner — glisse sur le vide pour en prendre plusieurs (V)' },
        { id: 'connect', label: 'Connecter les cartes (E)' },
        { id: 'pan', label: 'Déplacer le canvas (H)' },
      ]}
      actions={actions}
      actionsFin={[{
        id: 'fav',
        Icon: Star,
        label: isFav ? 'Retirer des favoris' : 'Ajouter aux favoris',
        onClick: onToggleFav,
        actif: isFav,
        couleurActive: '#f59e0b',
        remplirIcone: true,
      }, {
        id: 'actualiser',
        Icon: RefreshCw,
        label: refreshing ? 'Actualisation en cours...' : 'Actualiser mes notes',
        onClick: onRefresh,
        enCours: refreshing,
      }]}
    />
  )
}

// ─── Settings panel toggle ────────────────────────────────────────────────────

interface SettingsPanelProps {
  showGrid: boolean
  setShowGrid: (v: boolean) => void
  showMiniMap: boolean
  setShowMiniMap: (v: boolean) => void
}

function SettingsPanel({ showGrid, setShowGrid, showMiniMap, setShowMiniMap }: SettingsPanelProps) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()

  const activeMode = MODES.find(m => m.match(pathname)) ?? MODES[0]

  const canvasItems = [
    { label: 'Grille',     icon: <Grid3x3 size={13} />, value: showGrid,    toggle: () => setShowGrid(!showGrid) },
    { label: 'Mini-carte', icon: <MapIcon size={13} />,  value: showMiniMap, toggle: () => setShowMiniMap(!showMiniMap) },
  ]

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="canvas-float-pill"
        style={{
          display: 'flex', alignItems: 'center', gap: 5,
          padding: '5px 10px', cursor: 'pointer', border: 'none',
          color: 'var(--node-title)', fontSize: 12, fontWeight: 500,
        }}
        title="Changer de module"
      >
        <activeMode.Icon size={13} style={{ color: 'var(--node-meta)', flexShrink: 0 }} />
        <span style={{ maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>
          {activeMode.label}
        </span>
        <ChevronDown size={11} style={{ color: 'var(--node-meta)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s', flexShrink: 0 }} />
      </button>

      {open && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setOpen(false)} />
          <div
            className="canvas-float-pill"
            style={{ position: 'absolute', top: 42, left: 0, zIndex: 50, minWidth: 210, padding: '6px 0', overflow: 'hidden' }}
          >
            <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--node-meta)', padding: '4px 14px 6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Modules
            </p>
            {MODES.map(mode => {
              const isActive = mode.match(pathname)
              return (
                <button
                  key={mode.href}
                  onClick={() => { router.push(mode.href); setOpen(false) }}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 8,
                    padding: '8px 14px', background: isActive ? 'var(--canvas-bg)' : 'none',
                    border: 'none', cursor: 'pointer', color: 'var(--node-title)', fontSize: 12,
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--canvas-bg)')}
                  onMouseLeave={e => (e.currentTarget.style.background = isActive ? 'var(--canvas-bg)' : 'none')}
                >
                  <mode.Icon size={13} style={{ color: isActive ? '#3b82f6' : 'var(--node-meta)', flexShrink: 0 }} />
                  <span style={{ flex: 1, textAlign: 'left', color: isActive ? 'var(--node-title)' : 'var(--node-preview)' }}>
                    {mode.label}
                  </span>
                  {isActive && <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3b82f6', flexShrink: 0 }} />}
                </button>
              )
            })}

            <div style={{ height: 1, background: 'var(--float-border)', margin: '6px 0' }} />

            <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--node-meta)', padding: '4px 14px 6px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Canvas
            </p>
            {canvasItems.map(item => (
              <button
                key={item.label}
                onClick={() => { item.toggle() }}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '8px 14px', background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--node-title)', fontSize: 12,
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--canvas-bg)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'none')}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--node-preview)' }}>
                  {item.icon}
                  {item.label}
                </span>
                <span style={{
                  width: 28, height: 16, borderRadius: 8, position: 'relative', flexShrink: 0,
                  background: item.value ? '#3b82f6' : 'var(--node-border)',
                  transition: 'background 0.15s', display: 'inline-block',
                }}>
                  <span style={{
                    position: 'absolute', top: 2, left: item.value ? 14 : 2,
                    width: 12, height: 12, borderRadius: '50%',
                    background: '#fff', transition: 'left 0.15s',
                  }} />
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ─── Theme toggle inline ──────────────────────────────────────────────────────

function ThemeToggleInline() {
  const { theme, toggleTheme } = useTheme()
  return (
    <button
      onClick={toggleTheme}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: 30, height: 30, borderRadius: 8, background: 'none', border: 'none',
        cursor: 'pointer', color: 'var(--node-meta)',
      }}
      onMouseEnter={e => (e.currentTarget.style.color = 'var(--node-title)')}
      onMouseLeave={e => (e.currentTarget.style.color = 'var(--node-meta)')}
      title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
    >
      {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  )
}

// ─── Canvas inner ─────────────────────────────────────────────────────────────

interface NoteMapCanvasProps {
  notes: NoteData[]
  canvas: CanvasData
  user?: { email: string; name: string; avatarUrl?: string }
  title?: string
  dueCount?: number
  /** Cartes du quiz du jour (lot 6) : l'entrée « Quiz » n'apparaît que s'il y en a. */
  quizCount?: number
}

function NoteMapCanvasInner({ notes, canvas, user, title, dueCount, quizCount }: NoteMapCanvasProps) {
  const router = useRouter()
  const pathname = usePathname()
  const activeMode = MODES.find(m => m.match(pathname)) ?? MODES[0]
  const displayTitle = title ?? activeMode.label

  const isMobile = useIsMobile()
  const [activeTool, setActiveTool] = useState<Tool>('select')
  // Au téléphone, on arrive sur la carte pour la PARCOURIR : l'outil main doit
  // être actif d'entrée, sinon le premier geste (glisser) ne fait rien de ce
  // qu'on attend (retour Brice, 25/07/2026). `useIsMobile` rend false au premier
  // rendu (SSR), d'où la bascule à l'effet plutôt qu'un état initial.
  const mobileToolSetRef = useRef(false)
  useEffect(() => {
    if (isMobile && !mobileToolSetRef.current) {
      mobileToolSetRef.current = true
      setActiveTool('pan')
    }
  }, [isMobile])
  // Card de départ d'un lien en cours de tracé (outil crayon, geste tap → tap).
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null)
  const [quickOpen, setQuickOpen] = useState(false)
  const [previewNoteId, setPreviewNoteId] = useState<string | null>(null)
  const [lastPreviewNoteId, setLastPreviewNoteId] = useState<string | null>(null)
  const [favNoteIds, setFavNoteIds] = useState<Set<string>>(new Set())
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const reactFlowWrapper = useRef<HTMLDivElement>(null)

  // Table d'étude, brique A : la note ouverte ou posée en dernier, celle à
  // laquelle « Ça te rappelle peut-être… » cherche des voisines.
  const [ancreRappel, setAncreRappel] = useState<string | null>(null)
  const openPreview = useCallback((id: string) => {
    setPreviewNoteId(id)
    setLastPreviewNoteId(id)
    if (notes.some(n => n.id === id)) setAncreRappel(id)
  }, [notes])
  const closePreview = useCallback(() => {
    if (previewNoteId) setLastPreviewNoteId(previewNoteId)
    setPreviewNoteId(null)
  }, [previewNoteId])
  const togglePreview = useCallback(() => {
    if (previewNoteId) {
      closePreview()
    } else if (lastPreviewNoteId) {
      openPreview(lastPreviewNoteId)
    }
  }, [previewNoteId, lastPreviewNoteId, openPreview, closePreview])
  const singleClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [spacePressed, setSpacePressed] = useState(false)
  const [showMiniMap, setShowMiniMap] = useState(false)
  const [showGrid, setShowGrid] = useState(true)
  const [isDragOver, setIsDragOver] = useState(false)
  const [dropCounter, setDropCounter] = useState(0)
  // Message éphémère du drop extension (résolution en cours / note introuvable)
  const [dropNotice, setDropNotice] = useState<string | null>(null)

  // ── Picker de concepts (0.1.6) ──────────────────────────────────────────────
  const [conceptPickerOpen, setConceptPickerOpen] = useState(false)
  // Vue de l'accueil (06/12/2026) : la carte par défaut, la Vue concepts sur
  // demande (bascule à côté du titre, ou ?vue=concepts dans l'adresse).
  const [vueAccueil, setVueAccueil] = useState<VueAccueil>('carte')
  useEffect(() => {
    const demandee = vueDepuisRecherche(window.location.search)
    if (demandee !== 'carte') setVueAccueil(demandee)
  }, [])
  const changerVue = useCallback((v: VueAccueil) => {
    setVueAccueil(v)
    const { pathname, search, hash } = window.location
    window.history.replaceState(window.history.state, '', pathname + rechercheAvecVue(search, v) + hash)
  }, [])
  const dragEnterCounterRef = useRef(0)
  const { setCenter, screenToFlowPosition, flowToScreenPosition, getNode, getNodes, getInternalNode } = useReactFlow()
  // Table d'étude, brique B : le choix rapide du sens d'un lien (null = fermé).
  const [sensOuvert, setSensOuvert] = useState<SensOuvert | null>(null)
  const { x: vpX, y: vpY, zoom } = useViewport()

  const dotSize = 22 * zoom
  const dotPosX = ((vpX % dotSize) + dotSize) % dotSize
  const dotPosY = ((vpY % dotSize) + dotSize) % dotSize
  const dotBgStyle = {
    backgroundSize: `${dotSize}px ${dotSize}px`,
    backgroundPosition: `${dotPosX}px ${dotPosY}px`,
  }

  const canvasRef = useRef<HTMLDivElement>(null)
  const spotlightRef = useRef<HTMLDivElement>(null)

  // Rechargement à la demande, jamais tout seul (consigne de Brice, 05/11/2026) :
  // pas de minuterie, pas de router.refresh() périodique, pas de relecture au
  // retour de focus. Chaque refresh relit TOUTES les notes avec leur contenu,
  // la carte, et deux fois la session. Les gestes (poser, déplacer, lier,
  // supprimer) mettent l'écran à jour par leur propre réponse ; le drop d'une
  // note pas encore listée se résout contre /api/notes (onDrop, plus bas).
  // Pour le reste (une note synchronisée depuis l'extension), le bouton
  // « Actualiser » de la barre de droite. La transition dit quand c'est fini.
  const [actualisationEnCours, lancerActualisation] = useTransition()
  const actualiser = useCallback(() => {
    lancerActualisation(() => { router.refresh() })
  }, [router])

  useEffect(() => {
    // Le halo suit la souris : au doigt il ne peut rien suivre, et c'est un
    // listener + un repaint par mouvement pour rien (retour Brice, 25/07/2026).
    if (isMobile) return
    const el = canvasRef.current
    if (!el) return
    const spotlight = spotlightRef.current
    const onMove = (e: MouseEvent) => {
      if (!spotlight) return
      const rect = el.getBoundingClientRect()
      spotlight.style.setProperty('--mx', `${e.clientX - rect.left}px`)
      spotlight.style.setProperty('--my', `${e.clientY - rect.top}px`)
      spotlight.style.opacity = '1'
    }
    const onLeave = () => { if (spotlight) spotlight.style.opacity = '0' }
    el.addEventListener('mousemove', onMove)
    el.addEventListener('mouseleave', onLeave)
    return () => {
      el.removeEventListener('mousemove', onMove)
      el.removeEventListener('mouseleave', onLeave)
    }
  }, [isMobile])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA'

      if (e.code === 'Space' && !isInput) {
        e.preventDefault()
        setSpacePressed(true)
      }

      if (!isInput) {
        if (e.key === 'v' || e.key === 'V') setActiveTool('select')
        if (e.key === 'e' || e.key === 'E') setActiveTool('connect')
        if (e.key === 'h' || e.key === 'H') setActiveTool('pan')
        if (e.key === 'Escape') closePreview()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => { if (e.code === 'Space') setSpacePressed(false) }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp) }
  }, [])

  const savedNodeRef = useRef(new Map() as Map<string, string>)
  useMemo(() => { canvas.nodes.forEach(n => { if (n.noteId) savedNodeRef.current.set(n.noteId, n.id) }) }, [canvas.nodes])

  type PosMap = Map<string, {x: number; y: number}>
  const savedPositions = useMemo(() => {
    const map: PosMap = new Map()
    canvas.nodes.forEach(n => { if (n.noteId) map.set(n.noteId, { x: n.x, y: n.y }) })
    return map
  }, [canvas.nodes])

  // Groupes de notes (proto-dossiers / concepts) — même mécanique que les groupes de blocs
  const groupHandlersRef = useRef<GroupHandlers>({
    rename: () => {}, recolor: () => {}, promote: async () => false, dissolve: () => {}, resize: () => {},
  })

  const initialNodes: Node[] = useMemo(() => {
    const groupNodes: Node[] = canvas.nodes
      .filter(n => n.kind === 'group')
      .map(g => ({
        id: g.id, type: 'group',
        position: { x: g.x, y: g.y },
        style: { width: g.width, height: g.height, zIndex: -1 },
        data: { label: g.label ?? 'Groupe', color: g.color ?? 'blue', tagId: g.tagId ?? null, handlers: groupHandlersRef },
      }))
    // Nœuds-concept (0.1.6) — id RF = id DB
    const conceptNodes: Node[] = canvas.nodes
      .filter(n => n.kind === 'concept')
      .map(c => ({
        id: c.id, type: 'concept',
        position: { x: c.x, y: c.y },
        data: { label: c.label ?? 'concept', color: c.color, canvasId: canvas.id },
      }))
    const noteNodes: Node[] = canvas.nodes
      .filter(n => n.noteId != null && n.kind !== 'concept')
      .flatMap(n => {
        const note = notes.find(note => note.id === n.noteId)
        if (!note) return []
        return [{
          id: note.id, type: 'noteMap',
          position: { x: n.x, y: n.y },
          ...(n.parentId ? { parentId: n.parentId } : {}),
          style: { width: 260, height: 152 },
          data: { note, dbNodeId: n.id, canvasId: canvas.id },
        }]
      })
    // Brique C : les « 1 + 1 = 3 » de l'élève : id RF = id DB, comme le concept
    const syntheseNodes: Node[] = canvas.nodes
      .filter(n => n.kind === KIND_SYNTHESE)
      .map(s => ({
        id: s.id, type: 'synthese',
        position: { x: s.x, y: s.y },
        data: { texte: s.content ?? '', concept: s.label ?? null, tagId: s.tagId ?? null } satisfies DonneesSyntheseNode,
      }))
    return sortParentsFirst([...groupNodes, ...conceptNodes, ...syntheseNodes, ...noteNodes])
  },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  // 0.1.6 — table id CanvasNode (DB) -> id React Flow. Une carte de note a pour
  // id RF l'id de la NOTE, alors que les groupes et les concepts ont id RF = id
  // DB ; or un CanvasEdge reference TOUJOURS des ids de CanvasNode. Sans cette
  // traduction, source/target ne designaient aucun noeud et React Flow ignorait
  // silencieusement l'edge : c'est la cause des traits invisibles.
  const rfIdByDbId = useMemo(() => {
    const m = new Map<string, string>()
    canvas.nodes.forEach(n => m.set(n.id, n.noteId != null && n.kind !== 'concept' ? n.noteId : n.id))
    return m
  }, [canvas.nodes])

  const initialEdges: Edge[] = useMemo(() =>
    canvas.edges.flatMap(e => {
      const source = rfIdByDbId.get(e.fromId)
      const target = rfIdByDbId.get(e.toId)
      if (!source || !target) return []
      return [{
        id: e.id, source, target, type: 'trait',
        sourceHandle: e.fromHandle ?? undefined,
        targetHandle: e.toHandle ?? undefined,
        ...habillageLibelle(e.label),
        // Pas de `style` ici : depuis le 0.1.7 l'aspect du trait se déduit de ce
        // qu'il relie, et c'est `CanvasEdge.tsx` qui le décide. Un style posé au
        // site de construction serait ignoré, donc trompeur.
      }]
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  // « Actualiser » (router.refresh) rend une nouvelle liste de notes, mais les
  // cartes déjà posées gardaient la note du montage (initialNodes n'est
  // calculé qu'une fois). Quand la liste reçue change, chaque carte reprend sa
  // note (titre, aperçu, date, favicon, source) sans perdre sa position, sa
  // sélection ni ses liens : seul `data.note` change, et une carte inchangée
  // garde le même objet (pas de re-rendu). Une carte dont la note n'est plus
  // dans la liste (supprimée ailleurs) est retirée de la carte affichée, avec
  // ses traits, comme au montage ; rien n'est effacé en base. Pas de
  // minuterie : rien ne se passe sans le bouton ou un geste.
  const notesSynchronisees = useRef(notes)
  useEffect(() => {
    if (notesSynchronisees.current === notes) return
    notesSynchronisees.current = notes
    const parId = new Map(notes.map(n => [n.id, n]))
    const retirees = new Set(getNodes().filter(n => n.type === 'noteMap' && !parId.has(n.id)).map(n => n.id))
    setNodes(nds => {
      let change = false
      const suite = nds.flatMap(n => {
        if (n.type !== 'noteMap') return [n]
        const recue = parId.get(n.id)
        if (!recue) { change = true; return [] }
        const actuelle = (n.data as { note: NoteData }).note
        if (memeNote(actuelle, recue)) return [n]
        change = true
        return [{ ...n, data: { ...n.data, note: recue } }]
      })
      return change ? suite : nds
    })
    if (retirees.size > 0) {
      setEdges(eds => eds.filter(e => !retirees.has(e.source) && !retirees.has(e.target)))
      setLinkSourceId(id => (id && retirees.has(id) ? null : id))
    }
  }, [notes, getNodes, setNodes, setEdges])

  // 0.1.7 — le trait s'anime au survol de sa carte, et seulement là (variante 3
  // du labo). `avecSurvol` renvoie `edges` inchangé tant que rien n'est survolé,
  // donc aucun coût au repos ; c'est ce qui permet de garder l'effet sur un
  // canvas dense sans le faire clignoter en permanence.
  const [survole, setSurvole] = useState<string | null>(null)
  const edgesAffichees = useMemo(() => avecSurvol(edges, survole), [edges, survole])
  const connexionAutorisee = useMemo(() => connexionValide(edges), [edges])

  // 0.1.7 — détacher l'extrémité d'un trait pour la reposer sur une AUTRE
  // POIGNÉE DE LA MÊME CARTE. C'est le besoin esthétique : le trait sort du
  // mauvais côté, on veut le rattraper à la main sans le refaire.
  // Rebrancher sur une autre carte est refusé pour l'instant : ça touche aux
  // tags posés par un lien vers un concept et à la contrainte d'unicité.
  const onReconnect = useCallback(async (ancien: Edge, nouveau: Connection) => {
    if (nouveau.source !== ancien.source || nouveau.target !== ancien.target) return
    setEdges(eds => eds.map(e => e.id === ancien.id
      ? { ...e, sourceHandle: nouveau.sourceHandle, targetHandle: nouveau.targetHandle }
      : e))
    await fetch(`/api/canvas/${canvas.id}/edges/${ancien.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fromHandle: nouveau.sourceHandle, toHandle: nouveau.targetHandle }),
    })
  }, [setEdges, canvas.id])
  const handleNodeMouseEnter = useCallback((_: React.MouseEvent, n: Node) => setSurvole(n.id), [])
  const handleNodeMouseLeave = useCallback(() => setSurvole(null), [])

  // Le halo de la card armée (lien en cours) passe par la `className` du nœud
  // React Flow — cf. `.link-armed` dans globals.css. Rien à faire remonter
  // dans `data`, donc pas de re-rendu des cards elles-mêmes.
  const armLink = useCallback((id: string | null) => {
    setLinkSourceId(id)
    setNodes(nds => nds.map(n =>
      n.className === 'link-armed' || n.id === id
        ? { ...n, className: n.id === id ? 'link-armed' : undefined }
        : n
    ))
  }, [setNodes])

  // id RF -> id CanvasNode (DB), en creant le CanvasNode si la carte n'a jamais
  // ete persistee. Groupes et concepts ont deja id RF = id DB.
  const ensureDbNodeId = useCallback(async (node: Node): Promise<string | null> => {
    if (node.type !== 'noteMap') return node.id
    const known = savedNodeRef.current.get(node.id)
    if (known) return known
    const res = await fetch(`/api/canvas/${canvas.id}/nodes`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteId: node.id, x: node.position.x, y: node.position.y }),
    })
    if (!res.ok) return null
    const data = await res.json()
    savedNodeRef.current.set(node.id, data.id as string)
    setNodes(nds => nds.map(n => n.id === node.id
      ? { ...n, data: { ...n.data, dbNodeId: data.id, canvasId: canvas.id } } : n))
    return data.id as string
  }, [canvas.id, setNodes])


  // Double-clic = OUVRIR le poste de travail de la note (décision Brice 17/07 —
  // remplace l'ancien dépliage sur place, jugé inexploitables). Depuis le choix
  // du 03/12/2026 : en panneau à droite, la carte reste derrière, Echap referme.
  const [panneau, setPanneau] = useState<{ id: string; titre: string } | null>(null)
  const fermerPanneau = useCallback(() => setPanneau(null), [])
  const handleNodeDoubleClick = useCallback((_: React.MouseEvent, node: Node) => {
    if (singleClickTimerRef.current) {
      clearTimeout(singleClickTimerRef.current)
      singleClickTimerRef.current = null
    }
    if (node.type !== 'noteMap') return
    setPanneau({ id: node.id, titre: notes.find(n => n.id === node.id)?.title?.trim() || 'Note sans titre' })
  }, [notes])

  const handleNodeDragStop: OnNodeDrag = useCallback(async (_, node) => {
    // Nœud-concept ou « 1 + 1 = 3 » déplacé : position seulement (id RF = id DB)
    if (node.type === 'concept' || node.type === 'synthese') {
      await fetch(`/api/canvas/${canvas.id}/nodes/${node.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x: node.position.x, y: node.position.y }),
      })
      return
    }
    // Groupe déplacé : on persiste juste sa position (id RF = id DB du groupe)
    if (node.type === 'group') {
      await fetch(`/api/canvas/${canvas.id}/nodes/${node.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x: node.position.x, y: node.position.y }),
      })
      return
    }

    // Carte de note : s'assurer qu'elle est persistée en base
    const dbNodeId = await ensureDbNodeId(node)
    if (!dbNodeId) return

    // Rattachement/détachement à un groupe selon la zone survolée (« ça va avec ça » macro)
    const parent = node.parentId ? nodes.find(n => n.id === node.parentId) : undefined
    const abs = parent ? { x: parent.position.x + node.position.x, y: parent.position.y + node.position.y } : node.position
    const w = 260, h = 152
    const cx = abs.x + w / 2, cy = abs.y + h / 2
    const area = w * h
    let target: Node | undefined
    let best = 0
    for (const g of nodes) {
      if (g.type !== 'group') continue
      const gw = (g.style?.width as number) ?? 360
      const gh = (g.style?.height as number) ?? 260
      const ox = Math.max(0, Math.min(abs.x + w, g.position.x + gw) - Math.max(abs.x, g.position.x))
      const oy = Math.max(0, Math.min(abs.y + h, g.position.y + gh) - Math.max(abs.y, g.position.y))
      const overlap = ox * oy
      const inside = cx >= g.position.x && cx <= g.position.x + gw && cy >= g.position.y && cy <= g.position.y + gh
      if (overlap < area * 0.35 && !inside) continue
      const score = overlap + (inside ? area : 0)
      if (score > best) { best = score; target = g }
    }

    if (target && target.id !== node.parentId) {
      const tgt = target
      const rel = { x: abs.x - tgt.position.x, y: abs.y - tgt.position.y }
      setNodes(nds => sortParentsFirst(nds.map(n => n.id === node.id ? { ...n, parentId: tgt.id, position: rel } : n)))
      await fetch(`/api/canvas/${canvas.id}/nodes/${dbNodeId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId: tgt.id, x: rel.x, y: rel.y }),
      })
    } else if (!target && node.parentId) {
      setNodes(nds => nds.map(n => n.id === node.id ? { ...n, parentId: undefined, position: abs } : n))
      await fetch(`/api/canvas/${canvas.id}/nodes/${dbNodeId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId: null, x: abs.x, y: abs.y }),
      })
    } else {
      await fetch(`/api/canvas/${canvas.id}/nodes/${dbNodeId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x: node.position.x, y: node.position.y }),
      })
    }
  }, [canvas.id, nodes, setNodes, ensureDbNodeId])

  const onConnect = useCallback(async (params: Connection) => {
    if (!params.source || !params.target) return
    // Les ids RF ne sont pas les ids DB pour les cartes de note : on résout (et
    // on crée au besoin) le CanvasNode de chaque extrémité, sinon le POST viole
    // la FK CanvasEdge.from/to → CanvasNode et l'edge n'est jamais enregistré.
    const srcNode = getNode(params.source)
    const tgtNode = getNode(params.target)
    if (!srcNode || !tgtNode) return
    const [fromId, toId] = await Promise.all([ensureDbNodeId(srcNode), ensureDbNodeId(tgtNode)])
    if (!fromId || !toId) return
    // POST d'abord : l'edge local porte l'ID DB → nommable/supprimable sans reload
    const res = await fetch(`/api/canvas/${canvas.id}/edges`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fromId, toId,
        fromHandle: params.sourceHandle ?? null,
        toHandle: params.targetHandle ?? null,
      }),
    })
    if (!res.ok) return
    const dbEdge = await res.json()
    // Aspect décidé par `CanvasEdge.tsx` d'après les nœuds reliés (0.1.7) : le
    // trait qu'on vient de poser au crayon prend sa grammaire tout seul.
    setEdges(eds => addEdge({ ...params, id: dbEdge.id, type: 'trait', ...habillageLibelle(null) }, eds))
    // Brique B : tout de suite après le tracé, « ce lien, c'est quoi ? », posé
    // au milieu du trait. Pas sur un lien vers un concept : il dit déjà ce qu'il est.
    if (demanderSensALaCreation(srcNode.type, tgtNode.type)) {
      const a = getInternalNode(params.source)
      const b = getInternalNode(params.target)
      if (a && b) {
        const centre = (n: typeof a) => ({
          x: n.internals.positionAbsolute.x + (n.measured.width ?? 260) / 2,
          y: n.internals.positionAbsolute.y + (n.measured.height ?? 152) / 2,
        })
        const ca = centre(a), cb = centre(b)
        const ecran = flowToScreenPosition({ x: (ca.x + cb.x) / 2, y: (ca.y + cb.y) / 2 })
        setSensOuvert({ edgeId: dbEdge.id, x: ecran.x, y: ecran.y, label: null, existant: false })
      }
    }
  }, [setEdges, canvas.id, getNode, getInternalNode, flowToScreenPosition, ensureDbNodeId])

  // ── Table d'étude, brique C : « ton 1 + 1 = 3 » ──────────────────────────
  // Deux notes reliées, l'élève écrit ce qu'elles donnent ENSEMBLE. Le panneau
  // (SyntheseEditeur) crée, modifie et supprime ; ici on tient l'écran à jour.
  const [syntheseOuverte, setSyntheseOuverte] = useState<SyntheseOuverte | null>(null)
  const [invitation, setInvitation] = useState<{ a: string; b: string; sens: string | null; x: number; y: number } | null>(null)
  const fermerSynthese = useCallback(() => setSyntheseOuverte(null), [])
  const fermerInvitation = useCallback(() => setInvitation(null), [])
  const lienEntreNotes = useCallback((edge: Edge) =>
    getNode(edge.source)?.type === 'noteMap' && getNode(edge.target)?.type === 'noteMap', [getNode])

  const ecrireSynthese = useCallback((a: string, b: string, sens: string | null) => {
    const ia = getInternalNode(a)
    const ib = getInternalNode(b)
    const position = ia && ib ? positionSynthese(ia.internals.positionAbsolute, ib.internals.positionAbsolute) : undefined
    setInvitation(null)
    setSensOuvert(null)
    setSyntheseOuverte({ nodeId: null, a, b, sens, texte: '', tagId: null, concept: null, position })
  }, [getInternalNode])

  const ouvrirSynthese = useCallback((nodeId: string) => {
    const node = getNode(nodeId)
    if (!node) return
    const d = node.data as DonneesSyntheseNode
    const [a, b] = edges.filter(e => e.target === nodeId && getNode(e.source)?.type === 'noteMap').map(e => e.source)
    const lien = a && b ? edges.find(e => (e.source === a && e.target === b) || (e.source === b && e.target === a)) : undefined
    setSyntheseOuverte({
      nodeId, a: a ?? null, b: b ?? null,
      sens: typeof lien?.label === 'string' ? lien.label : null,
      texte: d.texte, tagId: d.tagId, concept: d.concept,
    })
  }, [getNode, edges])

  const syntheseCree = useCallback((r: ResultatCreation) => {
    setSyntheseOuverte(null)
    const data: DonneesSyntheseNode = { texte: r.node.content ?? '', concept: r.concept.name, tagId: r.concept.id }
    setNodes(nds => [...nds, { id: r.node.id, type: 'synthese', position: { x: r.node.x, y: r.node.y }, data }])
    setEdges(eds => [...eds, ...r.edges.map(e => ({
      id: e.id, source: e.noteId, target: r.node.id, type: 'trait', ...habillageLibelle(null),
    }))])
  }, [setNodes, setEdges])
  const syntheseModifiee = useCallback((nodeId: string, v: { texte: string; tagId: string; concept: string }) => {
    setSyntheseOuverte(null)
    const data: DonneesSyntheseNode = { texte: v.texte, concept: v.concept, tagId: v.tagId }
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data } : n))
  }, [setNodes])
  const syntheseSupprimee = useCallback((nodeId: string) => {
    setSyntheseOuverte(null)
    setNodes(nds => nds.filter(n => n.id !== nodeId))
    setEdges(eds => eds.filter(e => e.source !== nodeId && e.target !== nodeId))
  }, [setNodes, setEdges])

  // Défini APRÈS onConnect : la liste de dépendances est évaluée au rendu, une
  // référence plus haut lèverait une TDZ.
  const handleNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    // ── Crayon : le lien se trace en DEUX TAPS ────────────────────────────────
    // Tap sur la card de départ, tap sur la card d'arrivée. Remplace le tirage
    // d'une poignée de 9 px en opacity 0 — impraticable au doigt, et de toute
    // façon plus instinctif à la souris (retour Brice, 25/07/2026).
    if (activeTool === 'connect') {
      if (!linkSourceId) { armLink(node.id); return }
      if (linkSourceId === node.id) { armLink(null); return } // re-tap = on annule
      const source = linkSourceId
      armLink(null)
      // Le tap → tap ne passe PAS par `isValidConnection` (il appelle onConnect
      // directement), donc on refait le garde ici. Le trait est déjà à l'écran,
      // rien à expliquer : on désarme et on s'arrête.
      if (lienDejaPresent(edges, source, node.id)) return
      // Sans handles explicites, React Flow prend la première source et la
      // première cible : le trait partirait toujours du bas vers le haut, même
      // pour relier deux cartes côte à côte.
      const cotes = poigneesEntre(getInternalNode, source, node.id, { w: 260, h: 152 })
      onConnect({ source, target: node.id, ...cotes })
      return
    }

    // Au téléphone : un seul geste, il ouvre la note en lecture plein cadre.
    // Ni timer de 220 ms (le double-tap est pénible au doigt), ni aperçu latéral
    // de 300 px — c'est 80 % d'un écran de 375, illisible en dessous d'un grand
    // iPhone (retour Brice, 25/07/2026).
    // Brique C : un « 1 + 1 = 3 » s'ouvre pour être relu ou modifié.
    if (node.type === 'synthese') { ouvrirSynthese(node.id); return }
    if (isMobile) {
      if (node.type !== 'noteMap') return
      router.push(`/notes/${node.id}/lecture`)
      return
    }
    if (singleClickTimerRef.current) clearTimeout(singleClickTimerRef.current)
    singleClickTimerRef.current = setTimeout(() => {
      openPreview(node.id)
    }, 220)
  }, [activeTool, linkSourceId, armLink, onConnect, isMobile, router, openPreview, getInternalNode, edges, ouvrirSynthese])

  // Taper le vide annule le lien en cours (et referme l'aperçu au bureau).
  const handlePaneClick = useCallback(() => {
    if (linkSourceId) armLink(null)
  }, [linkSourceId, armLink])

  // Table d'étude, brique B (30/11) : un clic sur un lien rouvre le choix
  // rapide de son sens. Remplace le `window.prompt` du double-clic (0.1.6) :
  // nommer, retirer le nom et supprimer le lien passent tous par ce choix.
  const onEdgeClick = useCallback((e: React.MouseEvent, edge: Edge) => {
    setSensOuvert({
      edgeId: edge.id, x: e.clientX, y: e.clientY,
      label: typeof edge.label === 'string' ? edge.label : null, existant: true,
      entreNotes: lienEntreNotes(edge),
    })
  }, [lienEntreNotes])
  const fermerSens = useCallback(() => setSensOuvert(null), [])
  const choisirSens = useCallback(async (label: string | null) => {
    if (!sensOuvert) return
    const { edgeId, x, y } = sensOuvert
    setSensOuvert(null)
    // Rien posé, rien à écrire : ignorer le choix laisse le lien comme avant.
    if (!label && !sensOuvert.label) return
    const res = await fetch(`/api/canvas/${canvas.id}/edges/${edgeId}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label }),
    })
    if (!res.ok) return
    setEdges(eds => eds.map(e => e.id === edgeId ? { ...e, ...habillageLibelle(label) } : e))
    // Brique C : le lien entre deux notes a un sens, on propose (sans
    // insister) d'écrire ce qu'elles donnent ensemble.
    const lien = edges.find(e => e.id === edgeId)
    if (label && lien && lienEntreNotes(lien)) setInvitation({ a: lien.source, b: lien.target, sens: label, x, y })
  }, [sensOuvert, canvas.id, setEdges, edges, lienEntreNotes])
  const ecrireDepuisSens = useCallback(() => {
    if (!sensOuvert) return
    const lien = edges.find(e => e.id === sensOuvert.edgeId)
    if (lien) ecrireSynthese(lien.source, lien.target, sensOuvert.label)
  }, [sensOuvert, edges, ecrireSynthese])
  const supprimerLien = useCallback(async () => {
    if (!sensOuvert) return
    const { edgeId } = sensOuvert
    setSensOuvert(null)
    const res = await fetch(`/api/canvas/${canvas.id}/edges/${edgeId}`, { method: 'DELETE' })
    if (res.ok) setEdges(eds => eds.filter(e => e.id !== edgeId))
  }, [sensOuvert, canvas.id, setEdges])

  // Pose le nœud-concept au centre de la vue actuelle. L'accueil calcule ses
  // nœuds une seule fois, il peut donc ajouter le sien en direct — contrairement
  // au canvas d'une note, qui doit passer par son layout (cf. ConceptPicker).
  const addConceptNode = useCallback(async (tag: { id: string; name: string; color: string }) => {
    const center = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
    const res = await fetch(`/api/canvas/${canvas.id}/nodes`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'concept', tagId: tag.id, label: tag.name, color: tag.color, x: center.x - 80, y: center.y - 22 }),
    })
    if (!res.ok) return
    const dbNode = await res.json()
    setNodes(nds => [...nds, {
      id: dbNode.id, type: 'concept',
      position: { x: dbNode.x, y: dbNode.y },
      data: { label: tag.name, color: tag.color, canvasId: canvas.id },
    }])
    setConceptPickerOpen(false)
  }, [canvas.id, screenToFlowPosition, setNodes])

  const focusNote = useCallback((noteId: string) => {
    const node = nodes.find(n => n.id === noteId)
    if (node) setCenter(node.position.x + 130, node.position.y + 76, { zoom: 1.1, duration: 600 })
  }, [nodes, setCenter])

  const pinnedNoteIds = useMemo(() => new Set(nodes.map(n => n.id)), [nodes])

  const onDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault()
    dragEnterCounterRef.current = 0
    setIsDragOver(false)

    // ── Résolution de la note glissée ────────────────────────────────────────
    // Deux origines : drag interne (type 'noteId' = id JOURNAL) et drag depuis
    // l'extension ('noteId' = id LOCAL extension + text/plain « carnet-note:id »).
    // ⚠️ Bug corrigé le 17/07 : on prenait 'noteId' tel quel — pour un drag
    // extension c'était son id local, inconnu du journal → abandon silencieux
    // AVANT même la branche pont. On vérifie désormais chaque candidat.
    const rawId = e.dataTransfer.getData('noteId')
    const extRaw = e.dataTransfer.getData('application/x-carnet-note') || e.dataTransfer.getData('text/plain')
    const extParsed = extRaw.match(/^carnet-note:(.+)$/)?.[1]?.trim()

    let noteId = rawId && notes.some(n => n.id === rawId) ? rawId : ''
    let freshNote: NoteData | undefined
    // Candidat extension : le format explicite d'abord, sinon le rawId inconnu
    // du journal (c'est alors très probablement un id local extension)
    const extId = extParsed || (rawId && !noteId ? rawId : '')
    if (!noteId && extId) {
      {
        const match = notes.find(n => n.extensionNoteId === extId)
        if (match) {
          noteId = match.id
        } else {
          // La note vient d'être synchronisée : la page ne la connaît pas encore.
          // Avant : échec SILENCIEUX tant qu'on ne rechargeait pas (bug Brice 17/07).
          // On résout en direct contre l'API — avec retries (une sync peut être en
          // vol) — et si elle n'existe vraiment pas, on le DIT au lieu de mourir.
          setDropNotice('Note en cours de synchronisation…')
          for (let attempt = 0; attempt < 3 && !noteId; attempt++) {
            if (attempt > 0) await new Promise(r => setTimeout(r, 1500))
            try {
              const res = await fetch('/api/notes')
              if (!res.ok) continue
              const fresh: (NoteData & { tags?: unknown })[] = await res.json()
              const found = fresh.find(n => n.extensionNoteId === extId)
              if (found) {
                freshNote = { ...found, tags: [] }
                noteId = found.id
                router.refresh()
              }
            } catch { /* réseau — on retentera */ }
          }
          if (!noteId) {
            setDropNotice('Cette note n\'est pas encore dans le journal — vérifie « ✓ sync » dans l\'extension, puis re-glisse-la.')
            setTimeout(() => setDropNotice(null), 6000)
            router.refresh()
            return
          }
          setDropNotice(null)
        }
      }
    }
    if (!noteId) return
    if (nodes.some(n => n.id === noteId)) {
      setDropNotice('Cette note est déjà sur le canvas.')
      setTimeout(() => setDropNotice(null), 3000)
      return
    }

    // Center the node on the drop cursor position
    const position = screenToFlowPosition({ x: e.clientX - 130, y: e.clientY - 76 })
    const note = notes.find(n => n.id === noteId) ?? freshNote
    if (!note) return

    const res = await fetch(`/api/canvas/${canvas.id}/nodes`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteId, x: position.x, y: position.y }),
    })
    if (!res.ok) return
    const dbNode = await res.json()

    savedNodeRef.current.set(noteId, dbNode.id)
    setNodes(prev => [...prev, {
      id: noteId, type: 'noteMap',
      position,
      style: { width: 260, height: 152 },
      data: { note, dbNodeId: dbNode.id, canvasId: canvas.id },
    }])
    setDropCounter(c => c + 1)
    setAncreRappel(noteId)
  }, [nodes, notes, canvas.id, screenToFlowPosition, setNodes, router])

  // Table d'étude, brique A : « Poser à côté ». La note proposée se pose à
  // droite de la note ouverte, en escalier si on en pose plusieurs ; si la note
  // ouverte n'est pas sur le canvas (ouverte depuis le bac), au centre de la vue.
  const posesACote = useRef(0)
  useEffect(() => { posesACote.current = 0 }, [ancreRappel])
  const poserACote = useCallback(async (noteId: string): Promise<boolean> => {
    const note = notes.find(n => n.id === noteId)
    if (!note || getNode(noteId)) return false
    const k = posesACote.current
    const ancre = ancreRappel ? getInternalNode(ancreRappel) : undefined
    const position = ancre
      ? { x: ancre.internals.positionAbsolute.x + 300, y: ancre.internals.positionAbsolute.y + k * 175 }
      : (() => {
          const c = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
          return { x: c.x - 130 + k * 30, y: c.y - 76 + k * 30 }
        })()
    const res = await fetch(`/api/canvas/${canvas.id}/nodes`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteId, x: position.x, y: position.y }),
    })
    if (!res.ok) return false
    const dbNode = await res.json()
    posesACote.current = k + 1
    savedNodeRef.current.set(noteId, dbNode.id)
    setNodes(prev => [...prev, {
      id: noteId, type: 'noteMap',
      position,
      style: { width: 260, height: 152 },
      data: { note, dbNodeId: dbNode.id, canvasId: canvas.id },
    }])
    return true
  }, [notes, getNode, getInternalNode, ancreRappel, screenToFlowPosition, canvas.id, setNodes])

  // ── Groupes de notes : renommer / recolorer / promouvoir / dissoudre / redimensionner ──
  const patchNode = useCallback((id: string, body: Record<string, unknown>) =>
    fetch(`/api/canvas/${canvas.id}/nodes/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }), [canvas.id])

  const renameGroup = useCallback((id: string, label: string) => {
    patchNode(id, { label })
    setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, label } } : n))
  }, [patchNode, setNodes])

  const recolorGroup = useCallback((id: string, color: string) => {
    patchNode(id, { color })
    setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, color } } : n))
  }, [patchNode, setNodes])

  const dissolveGroup = useCallback(async (id: string) => {
    const group = nodes.find(n => n.id === id)
    if (!group) return
    // 0.1.5b — décision Brice : dissoudre AVERTIT mais GARDE le mapping.
    // Si ce groupe a un canvas de collection, il survit (retrouvable via Relire).
    try {
      const res = await fetch(`/api/collection/${id}/exists`)
      if (res.ok) {
        const { exists, title } = await res.json()
        if (exists && !window.confirm(
          `Ce groupe a un mapping en cours (« ${title} »).\n\n` +
          `Le groupe disparaît de l'accueil, mais ton mapping est CONSERVÉ — ` +
          `tu le retrouveras dans « Relire ».\n\nDissoudre le groupe ?`
        )) return
      }
    } catch { /* pas bloquant */ }
    const children = nodes.filter(n => n.parentId === id)
    for (const child of children) {
      const abs = { x: group.position.x + child.position.x, y: group.position.y + child.position.y }
      const childDbId = savedNodeRef.current.get(child.id)
      if (childDbId) patchNode(childDbId, { parentId: null, x: abs.x, y: abs.y })
    }
    setNodes(nds => nds.filter(n => n.id !== id).map(n => {
      if (n.parentId !== id) return n
      const abs = { x: group.position.x + n.position.x, y: group.position.y + n.position.y }
      return { ...n, parentId: undefined, position: abs }
    }))
    fetch(`/api/canvas/${canvas.id}/nodes/${id}`, { method: 'DELETE' })
  }, [nodes, patchNode, setNodes, canvas.id])

  // 0.1.3 « le nom sert » : les NOTES du groupe portent le concept (NoteTag) —
  // « ces notes expriment une même idée » devient de la donnée pour /concepts.
  const promoteGroupTag = useCallback(async (label: string, groupId: string) => {
    const noteIds = nodes
      .filter(n => n.parentId === groupId && n.type === 'noteMap')
      .map(n => n.id)
    const res = await fetch('/api/tags', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: label, noteIds }),
    })
    if (!res.ok) return false
    // Groupe VIVANT : mémoriser le concept sur le groupe — désormais y déposer
    // une note la tague, l'en sortir la détague (côté serveur, route PATCH nodes)
    const tag = await res.json()
    if (tag?.id) {
      await patchNode(groupId, { tagId: tag.id })
      setNodes(nds => nds.map(n => n.id === groupId ? { ...n, data: { ...n.data, tagId: tag.id } } : n))
    }
    return true
  }, [nodes, patchNode, setNodes])

  groupHandlersRef.current = {
    rename: renameGroup,
    recolor: recolorGroup,
    promote: promoteGroupTag,
    dissolve: dissolveGroup,
    resize: (id, p) => {
      patchNode(id, { width: p.width, height: p.height, x: p.x, y: p.y })
      setNodes(nds => nds.map(n => n.id === id ? { ...n, position: { x: p.x, y: p.y }, style: { ...n.style, width: p.width, height: p.height } } : n))
    },
    // 0.1.5 : ouvrir la collection (groupe de notes) dans son canvas de mapping.
    // La sync (membership additive + titre) se fait AVANT la navigation.
    openCollection: async (groupId) => {
      try { await fetch(`/api/collection/${groupId}/sync`, { method: 'POST' }) } catch { /* la page retentera */ }
      router.push(`/collection/${groupId}`)
    },
  }

  // Grouper les cartes de notes sélectionnées (le pendant macro des groupes de blocs)
  const creatingGroupRef = useRef(false)
  const selectedFreeNotes = nodes.filter(n => n.selected && n.type === 'noteMap' && !n.parentId)

  const handleGroupSelection = useCallback(async () => {
    if (creatingGroupRef.current) return
    creatingGroupRef.current = true
    try {
      const selected = nodes.filter(n => n.selected && n.type === 'noteMap' && !n.parentId)
      if (selected.length < 2) return
      const boxes = selected.map(n => ({ x: n.position.x, y: n.position.y, w: (n.style?.width as number) ?? 260, h: (n.style?.height as number) ?? 152 }))
      const minX = Math.min(...boxes.map(b => b.x)) - 28
      const minY = Math.min(...boxes.map(b => b.y)) - 52
      const maxX = Math.max(...boxes.map(b => b.x + b.w)) + 28
      const maxY = Math.max(...boxes.map(b => b.y + b.h)) + 28
      const color = GROUP_COLOR_KEYS[nodes.filter(n => n.type === 'group').length % GROUP_COLOR_KEYS.length]
      const res = await fetch(`/api/canvas/${canvas.id}/nodes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'group', label: 'Groupe', color, x: minX, y: minY, width: maxX - minX, height: maxY - minY }),
      })
      if (!res.ok) return
      const g = await res.json()
      const selectedIds = new Set(selected.map(n => n.id))
      setNodes(nds => sortParentsFirst([
        { id: g.id, type: 'group', position: { x: g.x, y: g.y }, style: { width: g.width, height: g.height, zIndex: -1 }, data: { label: g.label ?? 'Groupe', color: g.color ?? color, autoEdit: true, handlers: groupHandlersRef } },
        ...nds.map(n => selectedIds.has(n.id) ? { ...n, selected: false, parentId: g.id, position: { x: n.position.x - minX, y: n.position.y - minY } } : n),
      ]))
      for (const n of selected) {
        const dbId = savedNodeRef.current.get(n.id)
        if (dbId) patchNode(dbId, { parentId: g.id, x: n.position.x - minX, y: n.position.y - minY })
      }
    } finally {
      creatingGroupRef.current = false
    }
  }, [nodes, canvas.id, patchNode, setNodes])

  // 0.1.7 — groupe VIDE, posé là où on clique : le canvas d'une note l'avait,
  // pas l'accueil, où il fallait d'abord sélectionner deux cartes. `autoEdit`
  // ouvre le renommage tout de suite, un groupe sans nom ne sert à rien.
  const handleNewGroup = useCallback(async (e: React.MouseEvent) => {
    if (creatingGroupRef.current) return
    creatingGroupRef.current = true
    try {
      const pos = screenToFlowPosition({ x: e.clientX - 420, y: e.clientY - 120 })
      const color = GROUP_COLOR_KEYS[nodes.filter(n => n.type === 'group').length % GROUP_COLOR_KEYS.length]
      const res = await fetch(`/api/canvas/${canvas.id}/nodes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'group', label: 'Groupe', color, x: pos.x, y: pos.y, width: 360, height: 260 }),
      })
      if (!res.ok) return
      const g = await res.json()
      setNodes(nds => sortParentsFirst([
        { id: g.id, type: 'group', position: { x: g.x, y: g.y }, style: { width: g.width, height: g.height, zIndex: -1 }, data: { label: g.label ?? 'Groupe', color: g.color ?? color, autoEdit: true, handlers: groupHandlersRef } },
        ...nds,
      ]))
    } finally {
      creatingGroupRef.current = false
    }
  }, [nodes, canvas.id, setNodes, screenToFlowPosition])

  // Tool → ReactFlow props mapping
  // Crayon : le lien se trace en tap → tap (cf. handleNodeClick), donc les cards
  // ne sont pas déplaçables et le glissement reste libre pour se déplacer sur la
  // carte — indispensable au doigt, où les deux extrémités d'un lien sont
  // rarement à l'écran en même temps.
  // `mark` (sélection groupée) a disparu au 0.1.7 : il ne se distinguait de
  // `select` que par `SelectionMode.Full` (« la carte n'est prise que si elle
  // est ENTIÈREMENT dans le rectangle »), le geste était identique. On garde
  // `Partial`, le plus permissif : effleurer une carte la sélectionne.
  // `panOnDrag: [1]` = le bouton du milieu déplace la vue même en sélection.
  // Surtout PAS le bouton 2 : le clic droit ouvre le menu contextuel d'une carte.
  const toolProps = {
    select:  { panOnDrag: [1],           selectionOnDrag: true,  nodesConnectable: false, nodesDraggable: true,  selectionMode: SelectionMode.Partial },
    connect: { panOnDrag: true as const, selectionOnDrag: false, nodesConnectable: true,  nodesDraggable: false, selectionMode: SelectionMode.Partial },
    pan:     { panOnDrag: true as const, selectionOnDrag: false, nodesConnectable: false, nodesDraggable: false, selectionMode: SelectionMode.Partial },
  }

  const previewNote = previewNoteId ? notes.find(n => n.id === previewNoteId) : undefined
  const previewNoteTitle = previewNote?.title

  return (
    <div className="flex h-full overflow-hidden relative" style={{ background: 'var(--canvas-bg)' }}>

      {/* ── Canvas ── */}
      <div
        ref={canvasRef}
        className="canvas-root"
        style={{ cursor: spacePressed ? 'grab' : activeTool === 'pan' ? 'grab' : 'default' }}
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        onDragEnter={() => { dragEnterCounterRef.current++; setIsDragOver(true) }}
        onDragLeave={() => { dragEnterCounterRef.current--; if (dragEnterCounterRef.current === 0) setIsDragOver(false) }}
      >

        {/* Dot grid */}
        {showGrid && <div className="canvas-grid" style={dotBgStyle} />}
        {showGrid && !isMobile && <div ref={spotlightRef} className="canvas-dot-spotlight" style={dotBgStyle} />}

        {/* Drop zone overlay */}
        {isDragOver && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 100, pointerEvents: 'none',
            border: '2px dashed var(--node-handle)',
            borderRadius: 12,
            boxShadow: 'inset 0 0 40px rgba(59,130,246,0.06)',
          }} />
        )}

        {/* Message du drop extension — résolution en cours ou note introuvable */}
        {dropNotice && (
          <div style={{ position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', zIndex: 110 }}>
            <div className="canvas-float-pill" style={{ padding: '8px 14px', fontSize: 12, color: 'var(--node-title)', maxWidth: 420, textAlign: 'center' }}>
              {dropNotice}
            </div>
          </div>
        )}

        {/* Top gradient */}
        <div className="canvas-top-gradient" />

        {/* ── Crayon : l'état du geste, sinon il est invisible ──
            Le tap → tap ne s'annonce pas tout seul : sans cette ligne, on tape
            une card et « il ne se passe rien » (retour Brice, 25/07/2026). */}
        {activeTool === 'connect' && (
          <div style={{ position: 'absolute', bottom: 78, left: '50%', transform: 'translateX(-50%)', zIndex: 46, pointerEvents: 'none' }}>
            <div className="canvas-float-pill" style={{ padding: '7px 13px', fontSize: 12, color: 'var(--node-title)', display: 'flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap' }}>
              <Pencil size={12} style={{ color: '#3b82f6', flexShrink: 0 }} />
              {linkSourceId
                ? <>Touche la card d&apos;<strong style={{ fontWeight: 600 }}>arrivée</strong><span style={{ color: 'var(--node-meta)' }}>· retape la même pour annuler</span></>
                : <>Touche la card de <strong style={{ fontWeight: 600 }}>départ</strong></>
              }
            </div>
          </div>
        )}

        {/* ── Top-left — module switcher + titre ── */}
        <div style={{ position: 'absolute', top: 14, left: 14, zIndex: vueAccueil === 'concepts' ? 41 : 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <SettingsPanel
            showGrid={showGrid} setShowGrid={setShowGrid}
            showMiniMap={showMiniMap} setShowMiniMap={setShowMiniMap}
          />
          {/* Au téléphone, le dropdown dit déjà où tu es — même règle que les
              autres écrans, où le titre est volontairement absent. Ça rend la
              barre du haut à l'écran plutôt qu'à la signature. */}
          {!isMobile && (
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--node-title)', letterSpacing: '-0.02em', textShadow: '0 1px 3px rgba(0,0,0,0.12)' }}>
              {displayTitle}
            </span>
          )}
          <BasculeVue vue={vueAccueil} onChanger={changerVue} compacte={isMobile} />
        </div>

        {/* ── Top-right — avatar ── */}
        {user && (
          <div style={{ position: 'absolute', top: 14, right: 14, zIndex: vueAccueil === 'concepts' ? 41 : 20 }}>
            <AvatarBubble user={user} />
          </div>
        )}

        {/* ── Note preview panel (left overlay) ── */}
        <NotePreviewPanel note={previewNote} refreshTrigger={refreshTrigger} />

        {/* ── Drawer handle — ouvrir/fermer le panel ── */}
        {lastPreviewNoteId !== null && (
          <button
            onClick={togglePreview}
            title={previewNoteId ? 'Réduire la note' : 'Rouvrir la note'}
            style={{
              position: 'absolute',
              left: previewNoteId ? 314 : 14,
              top: 100,
              zIndex: 35,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 20, height: 36,
              padding: 0,
              cursor: 'pointer',
              background: 'var(--drawer-bg)',
              border: '1px solid var(--drawer-border)',
              borderLeft: previewNoteId ? 'none' : '1px solid var(--drawer-border)',
              borderRadius: previewNoteId ? '0 8px 8px 0' : '8px',
              boxShadow: 'var(--float-shadow)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              transition: 'left 0.25s ease',
            }}
          >
            {previewNoteId
              ? <ChevronLeft size={12} style={{ color: 'var(--drawer-icon)' }} />
              : <ChevronRight size={12} style={{ color: 'var(--drawer-icon)' }} />
            }
          </button>
        )}

        {/* ── Right toolbar ── */}
        <RightToolbar
          activeTool={activeTool}
          setActiveTool={setActiveTool}
          isFav={previewNoteId ? favNoteIds.has(previewNoteId) : false}
          onToggleFav={() => {
            if (!previewNoteId) return
            setFavNoteIds(s => {
              const next = new Set(s)
              next.has(previewNoteId) ? next.delete(previewNoteId) : next.add(previewNoteId)
              return next
            })
          }}
          onAddConcept={() => setConceptPickerOpen(o => !o)}
          onNewGroup={handleNewGroup}
          onRefresh={actualiser}
          refreshing={actualisationEnCours}
        />

        {/* ── Picker de concepts (0.1.6) — choisir/créer le concept à poser ──
            Extrait au 0.1.7 dans canvas/ConceptPicker.tsx, partagé avec le
            canvas d'une note. */}
        <ConceptPicker
          ouvert={conceptPickerOpen}
          onFermer={() => setConceptPickerOpen(false)}
          onChoisi={addConceptNode}
        />

        {/* ── Bottom-left — notes bubble ──
            Au téléphone : rien ici. « Notes » vit déjà dans la pile en bas à
            droite, et deux accès au même endroit pour la même chose, c'est de
            la place perdue — tout est groupé d'un côté (retour Brice, 25/07). */}
        {!isMobile && (
          <div style={{ position: 'absolute', bottom: 16, left: 14, zIndex: 20, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
            <RappelsTiroir canvasId={canvas.id} ancreNoteId={ancreRappel} dejaPosees={pinnedNoteIds} onPoser={poserACote} />
            <NotesBubble notes={notes} pinnedNoteIds={pinnedNoteIds} onFocus={focusNote} onPreview={openPreview} dropCounter={dropCounter} />
          </div>
        )}

        {/* ── Capture bar ──
            Pas au téléphone : la capture se fait depuis l'extension, et depuis
            que le tap ouvre la note, la barre n'avait plus de note cible de
            toute façon. Un bandeau de moins sur un écran qui doit respirer. */}
        {!isMobile && (
          <CaptureBar
            noteId={previewNoteId}
            noteTitle={previewNoteTitle}
            onMessageAdded={() => setRefreshTrigger(t => t + 1)}
          />
        )}

        {/* ── Bottom-right — theme + nav ──
            L'accueil a SA propre pill (celle de CanvasShell sert aux autres
            écrans) : elle doit se replier pareil au téléphone, sinon quatre
            entrées côte à côte passent sous la capture bar. */}
        <div className="safe-bottom-offset" style={{ position: 'absolute', bottom: showMiniMap ? 168 : undefined, right: 14, zIndex: 20 }}>
          {isMobile ? (
            <>
              {quickOpen && (
                <>
                  <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setQuickOpen(false)} />
                  <div className="canvas-float-pill" style={{ position: 'absolute', bottom: 100, right: 0, zIndex: 50, minWidth: 170, padding: '6px 0', overflow: 'hidden' }}>
                    <Link href="/review" onClick={() => setQuickOpen(false)}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 14px', fontSize: 13, color: 'var(--node-title)', textDecoration: 'none' }}
                    >
                      <History size={14} style={{ color: 'var(--node-meta)', flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>Relire</span>
                      {!!dueCount && dueCount > 0 && (
                        <span style={{ fontSize: 10, fontWeight: 600, color: '#fff', background: '#ef4444', borderRadius: 999, padding: '0 6px', lineHeight: '15px' }}>{dueCount}</span>
                      )}
                    </Link>
                    {!!quizCount && quizCount > 0 && (
                      <Link href="/quiz" onClick={() => setQuickOpen(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 14px', fontSize: 13, color: 'var(--node-title)', textDecoration: 'none' }}
                      >
                        <Star size={14} style={{ color: 'var(--node-meta)', flexShrink: 0 }} />
                        <span style={{ flex: 1 }}>Quiz du jour</span>
                        <span style={{ fontSize: 11, color: 'var(--node-meta)' }}>{quizCount}</span>
                      </Link>
                    )}
                    {/* « Notes » vient ici parce qu'on a retiré la bulle en bas
                        à gauche : un seul endroit pour la navigation. */}
                    <Link href="/notes" onClick={() => setQuickOpen(false)}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 14px', fontSize: 13, color: 'var(--node-preview)', textDecoration: 'none' }}
                    >
                      <FileText size={14} style={{ color: 'var(--node-meta)', flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>Notes</span>
                      <span style={{ fontSize: 11, color: 'var(--node-meta)' }}>{notes.length}</span>
                    </Link>
                    <div style={{ height: 1, background: 'var(--float-border)', margin: '4px 0' }} />
                    <div style={{ display: 'flex', alignItems: 'center', padding: '4px 8px' }}>
                      <ThemeToggleInline />
                    </div>
                  </div>
                </>
              )}
              <button
                onClick={() => setQuickOpen(o => !o)}
                className="canvas-float-pill"
                title="Actions rapides"
                style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 42, height: 42, border: 'none', cursor: 'pointer', color: 'var(--node-title)' }}
              >
                <MoreHorizontal size={18} />
                {!!dueCount && dueCount > 0 && (
                  <span style={{ position: 'absolute', top: -4, right: -4, fontSize: 10, fontWeight: 600, color: '#fff', background: '#ef4444', borderRadius: 999, padding: '0 5px', lineHeight: '16px' }}>{dueCount}</span>
                )}
              </button>
            </>
          ) : (
          <div className="canvas-float-pill" style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '4px 8px' }}>
            <ThemeToggleInline />
            <div style={{ width: 1, height: 16, background: 'var(--float-border)', margin: '0 4px' }} />
            <Link href="/review"
              title="Relire tes jugements A/B/C échus"
              style={{ fontSize: 12, color: dueCount ? 'var(--node-title)' : 'var(--node-meta)', padding: '4px 8px', borderRadius: 6, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 5 }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--node-title)'; (e.currentTarget as HTMLElement).style.background = 'var(--canvas-bg)' }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = dueCount ? 'var(--node-title)' : 'var(--node-meta)'; (e.currentTarget as HTMLElement).style.background = 'none' }}
            >
              Relire
              {!!dueCount && dueCount > 0 && (
                <span style={{ fontSize: 10, fontWeight: 600, color: '#fff', background: '#ef4444', borderRadius: 999, padding: '0 6px', lineHeight: '15px' }}>{dueCount}</span>
              )}
            </Link>
            {!!quizCount && quizCount > 0 && (
              <Link href="/quiz"
                title={`Quiz du jour : ${quizCount} carte${quizCount > 1 ? 's' : ''}`}
                style={{ fontSize: 12, color: 'var(--node-meta)', padding: '4px 8px', borderRadius: 6, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 5 }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--node-title)'; (e.currentTarget as HTMLElement).style.background = 'var(--canvas-bg)' }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--node-meta)'; (e.currentTarget as HTMLElement).style.background = 'none' }}
              >
                Quiz
                <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--node-title)', background: 'var(--canvas-bg)', border: '1px solid var(--float-border)', borderRadius: 999, padding: '0 6px', lineHeight: '15px' }}>{quizCount}</span>
              </Link>
            )}
            {/* Guide, Versions et Aide et idées : dans le menu du compte (30/11/2026). */}
            {[
              { href: '/notes', label: 'Notes' },
            ].map(({ href, label }) => (
              <Link key={href} href={href}
                style={{ fontSize: 12, color: 'var(--node-meta)', padding: '4px 8px', borderRadius: 6, textDecoration: 'none', display: 'block' }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--node-title)'; (e.currentTarget as HTMLElement).style.background = 'var(--canvas-bg)' }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--node-meta)'; (e.currentTarget as HTMLElement).style.background = 'none' }}
              >
                {label}
              </Link>
            ))}
          </div>
          )}
        </div>
        {/* Le panneau « Aide et idées », sans bouton : le menu du compte l'ouvre. */}
        <SupportBubble variant="cache" />

        {sensOuvert && (
          <SensDuLienChoix
            key={sensOuvert.edgeId}
            ouvert={sensOuvert}
            onChoisir={choisirSens}
            onSupprimer={supprimerLien}
            onFermer={fermerSens}
            onEcrire={ecrireDepuisSens}
          />
        )}
        {invitation && !sensOuvert && !syntheseOuverte && (
          <InvitationSynthese
            x={invitation.x} y={invitation.y}
            onEcrire={() => ecrireSynthese(invitation.a, invitation.b, invitation.sens)}
            onFermer={fermerInvitation}
          />
        )}
        {syntheseOuverte && (
          <SyntheseEditeur
            key={syntheseOuverte.nodeId ?? `nouveau-${syntheseOuverte.a}-${syntheseOuverte.b}`}
            canvasId={canvas.id}
            ouverte={syntheseOuverte}
            onCree={syntheseCree}
            onModifie={syntheseModifiee}
            onSupprime={syntheseSupprimee}
            onFermer={fermerSynthese}
          />
        )}

        {/* ── Vue concepts (06/12/2026) — par-dessus la carte, qui reste montée
            en dessous : revenir à la carte la retrouve telle quelle. ── */}
        {vueAccueil === 'concepts' && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 30 }}>
            <VueConcepts
              notes={notes}
              isMobile={isMobile}
              onOuvrirNote={(id, titre) => setPanneau({ id, titre })}
              onRetourCarte={() => changerVue('carte')}
            />
          </div>
        )}

        {/* ── ReactFlow ── */}
        <div
          ref={reactFlowWrapper}
          style={{ position: 'absolute', inset: 0, zIndex: 2 }}
        >
          {nodes.length === 0 && (
            <div style={{
              position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              zIndex: 1, pointerEvents: 'none',
            }}>
              <p style={{
                fontSize: 14, color: 'var(--node-meta)', fontWeight: 500,
                textAlign: 'center', lineHeight: 1.7,
              }}>
                Glisse une note depuis la liste ↙ pour l&apos;ajouter au canvas
              </p>
            </div>
          )}
          <ReactFlow
            nodes={nodes} edges={edgesAffichees}
            onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
            onConnect={onConnect} onEdgeClick={onEdgeClick} onNodeDragStop={handleNodeDragStop}
            onNodeClick={handleNodeClick}
            onNodeDoubleClick={handleNodeDoubleClick}
            onNodeMouseEnter={handleNodeMouseEnter}
            onNodeMouseLeave={handleNodeMouseLeave}
            onPaneClick={handlePaneClick}
            nodeTypes={nodeTypes} edgeTypes={canvasEdgeTypes}
            fitView fitViewOptions={{ padding: 0.12, maxZoom: 1 }}
            minZoom={0.08} maxZoom={2.5} deleteKeyCode={null}
            {...ASSISTANCE_CONNEXION}
            isValidConnection={connexionAutorisee}
            onReconnect={onReconnect}
            reconnectRadius={25}
            panOnScroll panOnScrollMode={PanOnScrollMode.Vertical}
            zoomOnScroll={false} zoomActivationKeyCode="Control"
            panActivationKeyCode="Space"
            proOptions={{ hideAttribution: true }}
            style={{ background: 'transparent', position: 'relative', zIndex: 2 }}
            {...toolProps[activeTool]}
          >
            {selectedFreeNotes.length >= 2 && (
              <Panel position="top-center">
                <button
                  onClick={handleGroupSelection}
                  className="canvas-float-pill"
                  style={{ padding: '7px 14px', fontSize: 12, fontWeight: 600, color: '#3b82f6', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <FolderPlus size={13} /> Grouper la sélection ({selectedFreeNotes.length})
                </button>
              </Panel>
            )}
            {showMiniMap && (
              <MiniMap nodeColor="var(--node-border)" maskColor="rgba(0,0,0,0.12)"
                style={{ background: 'var(--float-bg)', border: '1px solid var(--float-border)', borderRadius: 12, backdropFilter: 'blur(12px)' }}
              />
            )}
          </ReactFlow>
        </div>
      </div>
      {panneau && <PanneauNote noteId={panneau.id} titre={panneau.titre} onFermer={fermerPanneau} />}
    </div>
  )
}

// ─── Export ───────────────────────────────────────────────────────────────────

export default function NoteMapCanvas(props: NoteMapCanvasProps) {
  return (
    <ReactFlowProvider>
      <NoteMapCanvasInner {...props} />
    </ReactFlowProvider>
  )
}
