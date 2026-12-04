'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { ArrowLeft, Share2 } from 'lucide-react'
import { peuDeMatiere, vueGraphe, NEUTRE_CATEGORIE, type Graphe } from '@/lib/graphe-concepts-pur'

// React Flow chargé à la demande (même règle que la carte de l'accueil depuis
// le lot perf du 04/12) : seule cette page le télécharge, /concepts n'en porte
// rien. En attendant son code, un fond neutre de la même taille.
const GrapheConceptsFlow = dynamic(() => import('./GrapheConceptsFlow'), {
  ssr: false,
  loading: () => <div style={{ width: '100%', height: '100%' }} />,
})

const PILULE_ACTIVE = { background: 'var(--node-title)', color: 'var(--node-bg)' }
const PILULE = { background: 'var(--node-bg)', border: '1px solid var(--node-border)', color: 'var(--node-meta)' }

export default function GrapheConcepts({ graphe }: { graphe: Graphe }) {
  const [filtre, setFiltre] = useState<string | null>(null)
  const [toutMontrer, setToutMontrer] = useState(false)

  // Les catégories lues dans les données (comme /concepts : aucune liste en dur),
  // chacune avec la teinte de ses ronds pour servir de légende.
  const categories = useMemo(() => {
    const n = new Map<string, { nb: number; couleur: string }>()
    for (const c of graphe.noeuds) {
      if (!c.category) continue
      const e = n.get(c.category)
      if (e) e.nb++
      else n.set(c.category, { nb: 1, couleur: c.couleur })
    }
    return [...n.entries()].sort((a, b) => b[1].nb - a[1].nb)
  }, [graphe])

  const vue = useMemo(() => vueGraphe(graphe, filtre, toutMontrer), [graphe, filtre, toutMontrer])
  const manque = peuDeMatiere(graphe)

  const entete = (
    <div className="px-4 sm:px-6 pt-4 pb-2 max-w-5xl w-full mx-auto">
      <Link href="/concepts" className="inline-flex items-center gap-1 text-xs mb-2 rounded" style={{ color: 'var(--node-meta)' }}>
        <ArrowLeft size={13} aria-hidden /> Tes concepts
      </Link>
      <div className="flex items-center gap-2 mb-1">
        <Share2 size={18} aria-hidden style={{ color: 'var(--node-title)' }} />
        <h1 className="text-xl font-bold" style={{ color: 'var(--node-title)' }}>Le graphe de tes concepts</h1>
      </div>
      <p className="text-sm" style={{ color: 'var(--node-meta)' }}>
        Un rond par concept, plus gros quand il revient souvent. Un trait relie deux concepts présents sur une même note, plus épais quand ça arrive souvent.
      </p>
    </div>
  )

  if (manque) {
    return (
      <div className="flex-1 overflow-y-auto">
        {entete}
        <div className="max-w-md mx-auto px-6 py-12 text-center">
          <p className="text-sm mb-2" style={{ color: 'var(--node-title)' }}>Pas encore assez de matière pour un graphe</p>
          <p className="text-xs mb-6" style={{ color: 'var(--node-meta)' }}>
            {manque === 'trop-peu-de-concepts'
              ? `Il faut au moins 3 concepts posés sur tes notes, tu en as ${graphe.noeuds.length}.`
              : 'Tes concepts ne se croisent encore sur aucune note : un trait apparaît dès que deux concepts sont sur la même note.'}
          </p>
          <Link href="/concepts" className="inline-block text-[13px] px-4 py-2 rounded-full" style={PILULE_ACTIVE}>
            Relier des concepts depuis « Repéré dans tes notes »
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {entete}
      <div className="px-4 sm:px-6 max-w-5xl w-full mx-auto">
        {categories.length > 1 && (
          <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Filtrer par catégorie">
            <button
              type="button"
              onClick={() => setFiltre(null)}
              aria-pressed={filtre === null}
              className="text-[12px] px-3 py-1.5 rounded-full transition-colors"
              style={filtre === null ? PILULE_ACTIVE : PILULE}
            >
              Tout <span style={{ opacity: 0.7 }}>{graphe.noeuds.length}</span>
            </button>
            {categories.map(([cat, { nb, couleur }]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFiltre(filtre === cat ? null : cat)}
                aria-pressed={filtre === cat}
                className="text-[12px] px-3 py-1.5 rounded-full transition-colors inline-flex items-center gap-1.5"
                style={filtre === cat ? PILULE_ACTIVE : PILULE}
              >
                <span aria-hidden className="inline-block w-2 h-2 rounded-full" style={{ background: couleur === NEUTRE_CATEGORIE ? 'transparent' : couleur, border: couleur === NEUTRE_CATEGORIE ? `1px solid ${NEUTRE_CATEGORIE}` : 'none' }} />
                {cat} <span style={{ opacity: 0.7 }}>{nb}</span>
              </button>
            ))}
          </div>
        )}
        <p className="text-[11px] mb-1" style={{ color: 'var(--node-meta)' }} aria-live="polite">
          {vue.noeuds.length} concept{vue.noeuds.length > 1 ? 's' : ''} · {vue.aretes.length} lien{vue.aretes.length > 1 ? 's' : ''}
          {vue.masquees > 0 && (
            <>
              {' '}· {vue.masquees} lien{vue.masquees > 1 ? 's' : ''} {vue.seuil === 2 ? <>d&apos;une seule note</> : <>de moins de {vue.seuil} notes</>} masqué{vue.masquees > 1 ? 's' : ''} pour garder la vue lisible.{' '}
              <button type="button" className="underline rounded" onClick={() => setToutMontrer(true)}>Les montrer</button>
            </>
          )}
          {toutMontrer && vue.masquees === 0 && vue.seuil === 1 && vueGraphe(graphe, filtre).masquees > 0 && (
            <>
              {' '}· <button type="button" className="underline rounded" onClick={() => setToutMontrer(false)}>Ne garder que les liens qui reviennent</button>
            </>
          )}
          {vue.aretes.length === 0 && " · aucun lien entre ces concepts pour l'instant."}
        </p>
      </div>
      <div className="flex-1 min-h-[360px] relative">
        <GrapheConceptsFlow vue={vue} />
      </div>
    </div>
  )
}
