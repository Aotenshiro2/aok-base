'use client'

// Écran de l'équipe : valider ou écarter les liens concept -> leçon proposés
// par la recherche (base des cours, étape 2, 30/11/2026). Un concept = un
// panneau ; au clic, ses leçons, chacune validable d'un clic, ou tout d'un coup.
// Formations entières en tête de panneau (30/11/2026, demande de Brice).
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Check, X, ExternalLink, ArrowLeft, Search, GraduationCap } from 'lucide-react'
import type { ConceptAValider } from '@/lib/cours-liens'

const VIOLET = '#8B5CF6'
const VERT = '#059669'
const ROUGE = '#DC2626'
type Statut = 'valide' | 'rejete' | 'propose'

async function envoyer(ids: string[], statut: Statut): Promise<boolean> {
  try {
    const r = await fetch('/api/cours/liens', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, statut }) })
    return r.ok
  } catch { return false }
}

function Concept({ c, majStatut }: { c: ConceptAValider; majStatut: (ids: string[], s: Statut) => Promise<void> }) {
  const [ouvert, setOuvert] = useState(false)
  const proposes = c.liens.filter(l => l.statut === 'propose')
  const nbFormations = c.liens.filter(l => l.genre === 'formation').length
  const nbLecons = c.liens.length - nbFormations
  return (
    <section className="rounded-2xl mb-2 overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
      <button onClick={() => setOuvert(o => !o)} className="w-full flex items-center gap-3 px-4 py-3 text-left">
        <ChevronDown size={16} style={{ color: 'var(--node-meta)', flexShrink: 0, transform: ouvert ? 'none' : 'rotate(-90deg)', transition: 'transform 0.2s' }} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold" style={{ color: 'var(--node-title)' }}>{c.nom}</span>
          <span className="block text-xs mt-0.5" style={{ color: 'var(--node-meta)' }}>
            {c.membres} membre{c.membres > 1 ? 's' : ''} l&apos;emploie{c.membres > 1 ? 'nt' : ''}{nbFormations > 0 && <> · {nbFormations} formation{nbFormations > 1 ? 's' : ''} entière{nbFormations > 1 ? 's' : ''}</>} · {nbLecons} leçon{nbLecons > 1 ? 's' : ''}
          </span>
        </span>
        {proposes.length > 0
          ? <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: `${VIOLET}18`, color: VIOLET }}>{proposes.length} à voir</span>
          : <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: `${VERT}18`, color: VERT }}>{c.valides} validé{c.valides > 1 ? 's' : ''}</span>}
      </button>

      {ouvert && (
        <div style={{ borderTop: '1px solid var(--float-border)' }}>
          {proposes.length > 0 && (
            <div className="flex flex-wrap gap-2 px-4 py-2.5" style={{ borderBottom: '1px solid var(--float-border)' }}>
              <button onClick={() => majStatut(proposes.map(l => l.id), 'valide')} className="text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1" style={{ background: `${VERT}18`, color: VERT }}>
                <Check size={12} /> Tout valider ({proposes.length})
              </button>
              <button onClick={() => majStatut(proposes.map(l => l.id), 'rejete')} className="text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1" style={{ background: `${ROUGE}14`, color: ROUGE }}>
                <X size={12} /> Tout écarter
              </button>
            </div>
          )}
          {c.liens.map(l => (
            <div key={l.id} className="flex items-center gap-2 px-4 py-2" style={{ opacity: l.statut === 'rejete' ? 0.5 : 1 }}>
              {l.genre === 'formation' ? (
                <Link href={l.url} className="flex-1 min-w-0 hover:underline">
                  <span className="block text-[13px] font-semibold truncate" style={{ color: VIOLET }}>
                    <GraduationCap size={12} className="inline" /> Formation entière : {l.titre}
                  </span>
                  <span className="block text-[11px] truncate" style={{ color: 'var(--node-meta)' }}>
                    {l.formation}{l.score != null ? ` · ${Math.round(l.score * 100)} % en parlent` : ''} · le concept est dans son titre
                  </span>
                </Link>
              ) : (
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0 hover:underline">
                <span className="block text-[13px] truncate" style={{ color: 'var(--node-title)' }}>
                  {l.titre} <ExternalLink size={10} className="inline" style={{ color: 'var(--node-meta)' }} />
                </span>
                <span className="block text-[11px] truncate" style={{ color: 'var(--node-meta)' }}>
                  {l.formation} · trouvé dans {l.trouve === 'titre' ? 'le titre' : 'le texte'}
                </span>
              </a>
              )}
              <button onClick={() => majStatut([l.id], l.statut === 'valide' ? 'propose' : 'valide')} title={l.statut === 'valide' ? 'Annuler la validation' : 'Valider'}
                className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: l.statut === 'valide' ? VERT : `${VERT}18`, color: l.statut === 'valide' ? '#fff' : VERT }}>
                <Check size={14} />
              </button>
              <button onClick={() => majStatut([l.id], l.statut === 'rejete' ? 'propose' : 'rejete')} title={l.statut === 'rejete' ? 'Annuler' : 'Écarter'}
                className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: l.statut === 'rejete' ? ROUGE : `${ROUGE}14`, color: l.statut === 'rejete' ? '#fff' : ROUGE }}>
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default function LiensEquipe({ initial }: { initial: ConceptAValider[] }) {
  const [concepts, setConcepts] = useState(initial)
  const [recherche, setRecherche] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)

  const majStatut = async (ids: string[], statut: Statut) => {
    const avant = concepts
    const set = new Set(ids)
    setConcepts(cs => cs.map(c => {
      const liens = c.liens.map(l => (set.has(l.id) ? { ...l, statut } : l))
      return { ...c, liens, proposes: liens.filter(l => l.statut === 'propose').length, valides: liens.filter(l => l.statut === 'valide').length }
    }))
    setErreur(null)
    if (!(await envoyer(ids, statut))) { setConcepts(avant); setErreur('Le changement n’a pas été enregistré. Réessaie.') }
  }

  const q = recherche.trim().toLowerCase()
  const visibles = useMemo(() => (q ? concepts.filter(c => c.nom.includes(q)) : concepts), [concepts, q])
  const restants = concepts.reduce((n, c) => n + c.proposes, 0)
  const valides = concepts.reduce((n, c) => n + c.valides, 0)

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <Link href="/cours" className="text-xs flex items-center gap-1 mb-3" style={{ color: 'var(--node-meta)' }}>
          <ArrowLeft size={12} /> Mes cours
        </Link>
        <h1 className="text-lg font-semibold mb-1" style={{ color: 'var(--node-title)' }}>Concepts, formations et leçons</h1>
        <p className="text-sm mb-1" style={{ color: 'var(--node-meta)' }}>
          La recherche a proposé, pour chaque concept, des formations entières puis des leçons. Seuls les liens validés sont montrés aux membres, sur la page du concept, après leurs notes : les formations d&apos;abord, puis les leçons.
        </p>
        <p className="text-sm font-semibold mb-1" style={{ color: VIOLET }}>{restants} à voir · {valides} validés</p>
        <Link href="/glossaire/valider" className="text-xs underline inline-block mb-4" style={{ color: 'var(--node-meta)' }}>
          Les termes du glossaire à valider
        </Link>
        {erreur && <p className="text-sm font-semibold mb-3" style={{ color: ROUGE }}>{erreur}</p>}

        <label className="flex items-center gap-2 px-3 py-2 rounded-xl mb-4" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
          <Search size={14} style={{ color: 'var(--node-meta)' }} />
          <input value={recherche} onChange={e => setRecherche(e.target.value)} aria-label="Chercher un concept" placeholder="Chercher un concept"
            className="flex-1 bg-transparent outline-none text-sm" style={{ color: 'var(--node-title)' }} />
        </label>

        {visibles.map(c => <Concept key={c.nom} c={c} majStatut={majStatut} />)}
        {visibles.length === 0 && <p className="text-sm" style={{ color: 'var(--node-meta)' }}>Aucun concept.</p>}
      </div>
    </div>
  )
}
