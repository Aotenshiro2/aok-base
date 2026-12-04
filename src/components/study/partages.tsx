import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

// Ce que le canvas d'étude (StudyCanvas) partage avec les vues sans canvas
// (DocumentView pour la relecture, MessagePanel) : les couleurs des groupes et
// le badge d'un trade. Sorti de StudyCanvas.tsx le 04/12/2026 : importer ces
// valeurs depuis StudyCanvas tirait React Flow dans le paquet de /review.

// Palette sobre des groupes, « ça va avec ça »
// `ink` (0.1.7) : encre sombre posée SUR l'onglet, qui est rempli de `border`.
// Les cinq teintes sont pastel, donc une encre sombre reste lisible sur le
// canvas clair comme sur le sombre, ce que le nom coloré sur fond translucide
// ne permettait pas (il tombait à ~2,3:1 de contraste en clair).
// `text` n'est utilisé nulle part, gardé pour ne rien casser en aval.
export const GROUP_COLORS: Record<string, { border: string; bg: string; text: string; ink: string }> = {
  blue: { border: '#60a5fa', bg: 'rgba(96,165,250,0.07)', text: '#93c5fd', ink: '#0a1f3d' },
  green: { border: '#34d399', bg: 'rgba(52,211,153,0.07)', text: '#6ee7b7', ink: '#06281e' },
  amber: { border: '#fbbf24', bg: 'rgba(251,191,36,0.07)', text: '#fcd34d', ink: '#3b2a02' },
  purple: { border: '#a78bfa', bg: 'rgba(167,139,250,0.07)', text: '#c4b5fd', ink: '#231045' },
  pink: { border: '#f472b6', bg: 'rgba(244,114,182,0.07)', text: '#f9a8d4', ink: '#3f0c25' },
}

// Métadonnées du trade rattaché à un bloc, pour signaler « ceci est un trade » partout
// (sur le canvas ET dans le panneau des blocs disponibles).
// `fiche` (brief J2, 05/11/2026) : le lien vers la fiche du trade dans « Mes trades »
// (/journal?trade=<id>), posé quand le trade a des prix tapés ou un trade du broker lié.
export type TradeMeta = { index: number; outcome: string | null; startedAt: number | null; grade: string | null; fiche?: string | null }
export const OUTCOME_META: Record<string, { label: string; color: string }> = {
  gain: { label: 'Gain', color: '#22c55e' },
  perte: { label: 'Perte', color: '#ef4444' },
  be: { label: 'BE', color: 'var(--node-meta)' },
}
export function TradeBadge({ meta }: { meta: TradeMeta }) {
  const oc = meta.outcome ? OUTCOME_META[meta.outcome] : null
  const time = meta.startedAt ? new Date(meta.startedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : null
  const full = [`Trade ${meta.index}`, time, oc?.label, meta.grade ? `Note ${meta.grade}` : null].filter(Boolean).join(' · ')
  const style = { background: 'var(--node-bg)', border: `1px solid ${oc?.color ?? 'var(--node-border)'}`, color: oc?.color ?? 'var(--node-meta)' }
  const contenu = (
    <>
      ⌖ Trade {meta.index}{oc ? ` · ${oc.label}` : ''}{meta.grade ? ` · ${meta.grade}` : ''}
    </>
  )
  // Lien vers la fiche : le clic ne doit ni armer le bloc, ni lancer un glisser
  // sur le canvas (nodrag nopan), ni ouvrir l'édition du bloc.
  const arreter = (e: React.SyntheticEvent) => e.stopPropagation()
  return meta.fiche ? (
    <Link
      href={meta.fiche}
      title={`${full}. Ouvrir la fiche du trade`}
      aria-label={`Ouvrir la fiche du trade ${meta.index}`}
      className="nodrag nopan inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full whitespace-nowrap hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      style={style}
      draggable={false}
      onClick={arreter}
      onPointerDown={arreter}
      onMouseDown={arreter}
      onDoubleClick={arreter}
    >
      {contenu}<ArrowUpRight size={10} aria-hidden="true" />
    </Link>
  ) : (
    <span title={full} className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full whitespace-nowrap" style={style}>
      {contenu}
    </span>
  )
}
