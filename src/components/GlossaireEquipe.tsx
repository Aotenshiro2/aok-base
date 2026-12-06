'use client'

// Écran de l'équipe du glossaire (01/12/2026) : les termes proposés (reformulés
// depuis des documents extérieurs ou rédigés par l'IA) attendent ici. Un clic
// valide ou écarte un terme ; on coche pour valider ou écarter en lot ; « Corriger »
// ouvre le terme, la définition, l'explication et les synonymes.
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Check, X, ArrowLeft, Search, Pencil } from 'lucide-react'
import { rechercher, type StatutTerme } from '@/lib/glossaire-pur'
import type { TermeEquipe } from '@/lib/glossaire'
import type { SigleDeclare } from '@/lib/sens-sigles-pur'

const VIOLET = '#8B5CF6'
const VERT = '#059669'
const ROUGE = '#DC2626'

const SOURCES: Record<string, string> = {
  brice: 'Textes de Brice', pdf_mdm: 'PDF Maîtrise des Marchés', ict_reformule: 'Reformulé (doc. extérieur)', ia: 'Rédigé par l’IA', equipe: 'Équipe',
}
const ONGLETS: { statut: StatutTerme; label: string }[] = [
  { statut: 'propose', label: 'À voir' }, { statut: 'valide', label: 'Validés' }, { statut: 'ecarte', label: 'Écartés' },
]

async function poster(body: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const r = await fetch('/api/glossaire/equipe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    return { ok: r.ok, error: j?.error }
  } catch { return { ok: false } }
}

function Edition({ t, fermer, enregistrer }: { t: TermeEquipe; fermer: () => void; enregistrer: (t: TermeEquipe) => Promise<string | null> }) {
  const [terme, setTerme] = useState(t.terme)
  const [definition, setDefinition] = useState(t.definition)
  const [explication, setExplication] = useState(t.explication ?? '')
  const [synonymes, setSynonymes] = useState(t.synonymes.join(', '))
  const [erreur, setErreur] = useState<string | null>(null)
  const champ = { background: 'var(--canvas-bg)', border: '1px solid var(--node-border)', color: 'var(--node-title)' }
  const valider = async () => {
    const e = await enregistrer({ ...t, terme: terme.trim(), definition: definition.trim(), explication: explication.trim() || null, synonymes: synonymes.split(',').map(s => s.trim()).filter(Boolean) })
    if (e) setErreur(e); else fermer()
  }
  return (
    <div className="px-4 pb-4 space-y-2">
      <input value={terme} onChange={e => setTerme(e.target.value)} aria-label="Terme" className="w-full text-sm px-3 py-2 rounded-lg outline-none" style={champ} />
      <textarea value={definition} onChange={e => setDefinition(e.target.value)} rows={3} aria-label="Définition" className="w-full text-[13px] px-3 py-2 rounded-lg outline-none" style={champ} />
      <textarea value={explication} onChange={e => setExplication(e.target.value)} rows={4} aria-label="Explication plus longue (facultative)" placeholder="Explication plus longue (facultative)" className="w-full text-[13px] px-3 py-2 rounded-lg outline-none" style={champ} />
      <input value={synonymes} onChange={e => setSynonymes(e.target.value)} aria-label="Synonymes, séparés par des virgules" placeholder="Synonymes, séparés par des virgules" className="w-full text-[13px] px-3 py-2 rounded-lg outline-none" style={champ} />
      {erreur && <p className="text-xs font-semibold" style={{ color: ROUGE }}>{erreur}</p>}
      <div className="flex gap-2">
        <button onClick={valider} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={{ background: VERT, color: '#fff' }}>Enregistrer</button>
        <button onClick={fermer} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={{ color: 'var(--node-meta)' }}>Annuler</button>
      </div>
    </div>
  )
}

/** Les sens « Autre chose » que les membres donnent à leurs sigles (04/12/2026) :
 *  texte et nombre de membres, jamais un nom. Lecture seule : si un sens revient,
 *  l'équipe l'ajoute au glossaire comme un terme. null = table TagSens absente. */
function SensDeclares({ sigles }: { sigles: SigleDeclare[] | null }) {
  return (
    <section className="mt-10">
      <h2 className="text-sm font-semibold mb-1" style={{ color: 'var(--node-title)' }}>Sens déclarés par les membres</h2>
      <p className="text-xs mb-3" style={{ color: 'var(--node-meta)' }}>
        Quand un concept est un sigle du glossaire, on demande au membre ce qu&apos;il veut dire pour lui. Ici, les réponses « Autre chose » : si un sens revient, ajoute-le au glossaire.
      </p>
      {sigles === null ? (
        <p className="text-sm" style={{ color: 'var(--node-meta)' }}>Pas encore disponible (table TagSens à créer).</p>
      ) : sigles.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--node-meta)' }}>Aucun sens déclaré pour l&apos;instant.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {sigles.map(s => (
            <div key={s.sigle} className="rounded-xl px-3 py-2" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
              <p className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>
                {s.sigle} <span className="text-xs font-normal" style={{ color: 'var(--node-meta)' }}>· {s.membres} membre{s.membres > 1 ? 's' : ''}</span>
              </p>
              <ul className="mt-1">
                {s.sens.map(e => (
                  <li key={e.texte} className="text-[13px]" style={{ color: 'var(--node-preview)' }}>
                    {e.texte} <span className="text-xs" style={{ color: 'var(--node-meta)' }}>({e.membres})</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default function GlossaireEquipe({ initial, sensDeclares = null }: { initial: TermeEquipe[]; sensDeclares?: SigleDeclare[] | null }) {
  const [termes, setTermes] = useState(initial)
  const [onglet, setOnglet] = useState<StatutTerme>('propose')
  const [recherche, setRecherche] = useState('')
  const [coches, setCoches] = useState<Set<string>>(new Set())
  const [edite, setEdite] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  const duStatut = useMemo(() => termes.filter(t => t.statut === onglet), [termes, onglet])
  const visibles = useMemo(() => rechercher(recherche, duStatut), [recherche, duStatut])
  const compte = (s: StatutTerme) => termes.filter(t => t.statut === s).length

  const majStatut = async (ids: string[], statut: StatutTerme) => {
    const avant = termes
    const set = new Set(ids)
    setTermes(ts => ts.map(t => (set.has(t.id) ? { ...t, statut } : t)))
    setCoches(new Set())
    setErreur(null)
    const r = await poster({ ids, statut })
    if (!r.ok) { setTermes(avant); setErreur('Le changement n’a pas été enregistré. Réessaie.') }
  }

  const enregistrer = async (n: TermeEquipe): Promise<string | null> => {
    const r = await poster({ id: n.id, corriger: { terme: n.terme, definition: n.definition, explication: n.explication ?? '', synonymes: n.synonymes } })
    if (!r.ok) return r.error ?? 'Le changement n’a pas été enregistré. Réessaie.'
    setTermes(ts => ts.map(t => (t.id === n.id ? { ...t, ...n, nomNormalise: n.terme.toLowerCase() } : t)))
    return null
  }

  const basculer = (id: string) => setCoches(c => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const tousCoches = visibles.length > 0 && visibles.every(t => coches.has(t.id))

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <Link href="/glossaire" className="text-xs flex items-center gap-1 mb-3" style={{ color: 'var(--node-meta)' }}>
          <ArrowLeft size={12} /> Glossaire
        </Link>
        <h1 className="text-lg font-semibold mb-1" style={{ color: 'var(--node-title)' }}>Termes du glossaire</h1>
        <p className="text-sm mb-1" style={{ color: 'var(--node-meta)' }}>
          Les termes des textes de Brice et du PDF sont déjà validés. Les termes reformulés ou rédigés par l&apos;IA attendent ici : seuls les termes validés sont montrés aux membres.
        </p>
        <p className="text-sm mb-4" style={{ color: 'var(--node-meta)' }}>
          Les leçons d&apos;un terme se valident avec celles des concepts, sur <Link href="/cours/liens" className="underline" style={{ color: VIOLET }}>Concepts, formations et leçons</Link>.
        </p>
        {erreur && <p className="text-sm font-semibold mb-3" style={{ color: ROUGE }}>{erreur}</p>}

        <div className="flex gap-2 mb-3">
          {ONGLETS.map(o => (
            <button key={o.statut} onClick={() => { setOnglet(o.statut); setCoches(new Set()) }} className="text-xs font-semibold px-3 py-1.5 rounded-full"
              style={onglet === o.statut ? { background: VIOLET, color: '#fff' } : { background: `${VIOLET}14`, color: VIOLET }}>
              {o.label} ({compte(o.statut)})
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 px-3 py-2 rounded-xl mb-3" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
          <Search size={14} style={{ color: 'var(--node-meta)' }} />
          <input value={recherche} onChange={e => setRecherche(e.target.value)} aria-label="Chercher un terme" placeholder="Chercher un terme"
            className="flex-1 bg-transparent outline-none text-sm" style={{ color: 'var(--node-title)' }} />
        </label>

        {visibles.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <label className="text-xs flex items-center gap-1.5" style={{ color: 'var(--node-meta)' }}>
              <input type="checkbox" checked={tousCoches} onChange={() => setCoches(tousCoches ? new Set() : new Set(visibles.map(t => t.id)))} />
              Tout cocher
            </label>
            {coches.size > 0 && onglet !== 'valide' && (
              <button onClick={() => majStatut([...coches], 'valide')} className="text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1" style={{ background: `${VERT}18`, color: VERT }}>
                <Check size={12} /> Valider ({coches.size})
              </button>
            )}
            {coches.size > 0 && onglet !== 'ecarte' && (
              <button onClick={() => majStatut([...coches], 'ecarte')} className="text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1" style={{ background: `${ROUGE}14`, color: ROUGE }}>
                <X size={12} /> Écarter ({coches.size})
              </button>
            )}
            {coches.size > 0 && onglet !== 'propose' && (
              <button onClick={() => majStatut([...coches], 'propose')} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={{ background: `${VIOLET}14`, color: VIOLET }}>
                Remettre à voir ({coches.size})
              </button>
            )}
          </div>
        )}

        {visibles.map(t => (
          <section key={t.id} className="rounded-2xl mb-2 overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
            <div className="flex items-start gap-3 px-4 py-3">
              <input type="checkbox" className="mt-1" aria-label={`Cocher ${t.terme}`} checked={coches.has(t.id)} onChange={() => basculer(t.id)} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>{t.terme}</p>
                <p className="text-[13px] mt-0.5" style={{ color: 'var(--node-preview)' }}>{t.definition}</p>
                {t.explication && <p className="text-xs mt-1 line-clamp-3" style={{ color: 'var(--node-meta)' }}>{t.explication}</p>}
                <p className="text-[11px] mt-1" style={{ color: 'var(--node-meta)' }}>
                  {SOURCES[t.source] ?? t.source}{t.origine ? ` · ${t.origine}` : ''}{t.synonymes.length ? ` · aussi : ${t.synonymes.join(', ')}` : ''} · {t.nbPages} page{t.nbPages > 1 ? 's' : ''} · {t.lecons} leçon{t.lecons > 1 ? 's' : ''} validée{t.lecons > 1 ? 's' : ''}
                </p>
              </div>
              <div className="flex flex-col gap-1.5 flex-shrink-0">
                <button onClick={() => majStatut([t.id], t.statut === 'valide' ? 'propose' : 'valide')} title={t.statut === 'valide' ? 'Annuler la validation' : 'Valider'}
                  className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: t.statut === 'valide' ? VERT : `${VERT}18`, color: t.statut === 'valide' ? '#fff' : VERT }}>
                  <Check size={14} />
                </button>
                <button onClick={() => majStatut([t.id], t.statut === 'ecarte' ? 'propose' : 'ecarte')} title={t.statut === 'ecarte' ? 'Annuler' : 'Écarter'}
                  className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: t.statut === 'ecarte' ? ROUGE : `${ROUGE}14`, color: t.statut === 'ecarte' ? '#fff' : ROUGE }}>
                  <X size={14} />
                </button>
                <button onClick={() => setEdite(e => (e === t.id ? null : t.id))} title="Corriger"
                  className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: `${VIOLET}14`, color: VIOLET }}>
                  <Pencil size={13} />
                </button>
              </div>
            </div>
            {edite === t.id && <Edition t={t} fermer={() => setEdite(null)} enregistrer={enregistrer} />}
          </section>
        ))}
        {visibles.length === 0 && <p className="text-sm" style={{ color: 'var(--node-meta)' }}>Aucun terme ici.</p>}
        <SensDeclares sigles={sensDeclares} />
      </div>
    </div>
  )
}
