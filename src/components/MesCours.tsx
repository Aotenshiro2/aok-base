'use client'

// « Mes cours » (base des cours, étape 1, 30/11/2026). Une formation = un
// panneau simple (titre, leçons, tes notes, accès) ; le détail s'ouvre au clic :
// sections, leçons, et sous chaque leçon tes notes de cours.
// Cours libres (lot 1, 06/12/2026) : sous celles de l'Académie, les formations
// suivies ailleurs (YouTube, Skool, autre), même panneau, épisodes au lieu de
// leçons. Un geste pour en créer une (titre, plateforme, adresse facultative),
// puis les épisodes un par un. Retirer = deletedAt, rien n'est effacé.
// Devoirs (lot 4, 07/12/2026) : dans chaque formation ouverte, ses devoirs et
// « Ajouter un devoir » (src/components/cours/DevoirsFormation.tsx).
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, GraduationCap, ExternalLink, Search, Check, Plus, X } from 'lucide-react'
import type { FormationCatalogue } from '@/lib/cours-catalogue'
import { LIBELLE_PLATEFORME, PLATEFORMES_LIBRES, type FormationLibre, type PlateformeLibre, type EpisodeLigne } from '@/lib/cours-libre-pur'
import type { DevoirResume } from '@/lib/devoir-pur'
import DevoirsFormation from '@/components/cours/DevoirsFormation'
import type { SourceDevoir } from '@/components/cours/Devoir'

const VIOLET = '#8B5CF6'

function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function duree(s: number | null): string | null {
  if (!s || s <= 0) return null
  const m = Math.round(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`
}

function Formation({ f, ouvertDefaut, filtre, devoirs, sourceDevoir }: {
  f: FormationCatalogue; ouvertDefaut: boolean; filtre: string; devoirs: DevoirResume[]; sourceDevoir?: SourceDevoir
}) {
  const [ouvert, setOuvert] = useState(ouvertDefaut)
  useEffect(() => { if (ouvertDefaut) setOuvert(true) }, [ouvertDefaut])

  const sections = useMemo(() => {
    if (!filtre) return f.sections
    return f.sections
      .map(s => ({ ...s, lecons: s.lecons.filter(l => norm(l.titre).includes(filtre) || l.notes.some(n => norm(n.titre).includes(filtre))) }))
      .filter(s => s.lecons.length > 0)
  }, [f.sections, filtre])

  return (
    <section id={`f-${f.slug}`} className="rounded-2xl mb-3 overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)', scrollMarginTop: 70 }}>
      <button onClick={() => setOuvert(o => !o)} className="w-full flex items-center gap-3 px-4 py-3 text-left">
        <ChevronDown size={16} style={{ color: 'var(--node-meta)', flexShrink: 0, transform: ouvert ? 'none' : 'rotate(-90deg)', transition: 'transform 0.2s' }} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold" style={{ color: 'var(--node-title)' }}>{f.titre}</span>
          <span className="block text-xs mt-0.5" style={{ color: 'var(--node-meta)' }}>
            {f.nbLecons} leçon{f.nbLecons > 1 ? 's' : ''}
            {f.nbNotes > 0 && <span style={{ color: VIOLET, fontWeight: 600 }}> · {f.nbNotes} note{f.nbNotes > 1 ? 's' : ''} de toi</span>}
            {devoirs.length > 0 && <span style={{ color: VIOLET, fontWeight: 600 }}> · {devoirs.length} devoir{devoirs.length > 1 ? 's' : ''}</span>}
          </span>
        </span>
        {f.acces && (
          <span className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 text-[#059669] dark:text-emerald-400" style={{ background: '#10B98120' }}>
            <Check size={12} /> Tu y as accès
          </span>
        )}
      </button>

      {ouvert && (
        <div style={{ borderTop: '1px solid var(--float-border)' }}>
          {sections.map((s, i) => (
            <div key={s.id ?? `sans-${i}`} className="px-4 py-2">
              {s.titre && <div className="text-xs font-semibold uppercase tracking-wide py-1.5" style={{ color: 'var(--node-meta)' }}>{s.titre}</div>}
              <ol className="flex flex-col">
                {s.lecons.map(l => (
                  <li key={l.id} id={`l-${l.id}`} className="py-1.5" style={{ scrollMarginTop: 70 }}>
                    <div className="flex items-start gap-2">
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0 text-sm hover:underline" style={{ color: 'var(--node-title)' }}>
                        {l.titre}
                        <ExternalLink size={11} className="inline ml-1 align-baseline" style={{ color: 'var(--node-meta)' }} />
                      </a>
                      {duree(l.dureeS) && <span className="text-xs flex-shrink-0" style={{ color: 'var(--node-meta)' }}>{duree(l.dureeS)}</span>}
                    </div>
                    {l.notes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {l.notes.map(n => (
                          <Link key={n.id} href={`/notes/${n.id}`} className="text-xs px-2 py-0.5 rounded-full max-w-full truncate" style={{ background: `${VIOLET}18`, color: VIOLET, fontWeight: 600 }}>
                            {n.titre || 'Note sans titre'}
                          </Link>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ))}
          <DevoirsFormation devoirs={devoirs} rattachement={{ type: 'academie', moduleSlug: f.slug, formation: f.titre }} source={sourceDevoir} />
        </div>
      )}
    </section>
  )
}

// ─── Cours libres ────────────────────────────────────────────────────────────

/** Les écritures des cours libres. Par défaut les routes /api/cours/libres ;
 *  remplaçable (aperçu sur données fictives). */
export type SourceLibres = {
  creer: (f: { titre: string; plateforme: PlateformeLibre; url: string }) => Promise<FormationLibre>
  ajouterEpisode: (coursId: string, e: { titre: string; url: string }) => Promise<EpisodeLigne>
  retirer: (coursId: string) => Promise<void>
}

async function appel<T>(url: string, init: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(typeof j?.error === 'string' ? j.error : 'Impossible pour l\'instant.')
  return j as T
}

const SOURCE_API: SourceLibres = {
  creer: f => appel('/api/cours/libres', { method: 'POST', body: JSON.stringify(f) }),
  ajouterEpisode: (id, e) => appel(`/api/cours/libres/${id}/episodes`, { method: 'POST', body: JSON.stringify(e) }),
  retirer: async id => { await appel(`/api/cours/libres/${id}`, { method: 'DELETE' }) },
}

const champ = 'w-full px-3 py-2 rounded-lg text-sm outline-none bg-transparent'
const styleChamp = { border: '1px solid var(--node-border)', color: 'var(--node-title)' }

function AjouterEpisode({ onAjouter, ouvertDefaut = false }: { onAjouter: (e: { titre: string; url: string }) => Promise<void>; ouvertDefaut?: boolean }) {
  const [ouvert, setOuvert] = useState(ouvertDefaut)
  const [titre, setTitre] = useState('')
  const [url, setUrl] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const refTitre = useRef<HTMLInputElement>(null)
  useEffect(() => { if (ouvert) refTitre.current?.focus() }, [ouvert])

  const valider = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!titre.trim() || envoi) return
    setEnvoi(true); setErreur('')
    try {
      await onAjouter({ titre: titre.trim(), url: url.trim() })
      setTitre(''); setUrl('')
      refTitre.current?.focus()
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Impossible pour l\'instant.')
    } finally {
      setEnvoi(false)
    }
  }

  if (!ouvert) {
    return (
      <button onClick={() => setOuvert(true)} className="flex items-center gap-1.5 text-xs font-semibold py-1.5" style={{ color: VIOLET }}>
        <Plus size={13} /> Ajouter un épisode
      </button>
    )
  }
  return (
    <form onSubmit={valider} className="w-full flex flex-col sm:flex-row sm:flex-wrap gap-2 py-2" aria-label="Ajouter un épisode">
      <input ref={refTitre} value={titre} onChange={e => setTitre(e.target.value)} placeholder="Titre de l'épisode" aria-label="Titre de l'épisode" className={`${champ} sm:flex-1 sm:w-auto`} style={styleChamp} />
      <input value={url} onChange={e => setUrl(e.target.value)} placeholder="Lien, facultatif" aria-label="Lien de l'épisode, facultatif" inputMode="url" className={`${champ} sm:flex-1 sm:w-auto`} style={styleChamp} />
      <div className="flex gap-2 flex-shrink-0">
        <button type="submit" disabled={!titre.trim() || envoi} className="text-sm font-semibold px-3 py-2 rounded-lg text-white disabled:opacity-50" style={{ background: VIOLET }}>
          Ajouter
        </button>
        <button type="button" onClick={() => setOuvert(false)} aria-label="Fermer" className="px-2 rounded-lg" style={{ color: 'var(--node-meta)' }}>
          <X size={16} />
        </button>
      </div>
      {erreur && <p className="text-xs sm:basis-full" style={{ color: '#DC2626' }}>{erreur}</p>}
    </form>
  )
}

function FormationLibrePanneau({ f, ouvertDefaut, nouvelle = false, filtre, source, onMaj, onRetiree, devoirs, sourceDevoir }: {
  f: FormationLibre; ouvertDefaut: boolean; nouvelle?: boolean; filtre: string; source: SourceLibres
  devoirs: DevoirResume[]; sourceDevoir?: SourceDevoir
  onMaj: (f: FormationLibre) => void; onRetiree: (id: string) => void
}) {
  const [ouvert, setOuvert] = useState(ouvertDefaut)
  useEffect(() => { if (ouvertDefaut) setOuvert(true) }, [ouvertDefaut])

  const sections = useMemo(() => {
    if (!filtre) return f.sections
    return f.sections
      .map(s => ({ ...s, episodes: s.episodes.filter(e => norm(e.titre).includes(filtre) || e.notes.some(n => norm(n.titre).includes(filtre))) }))
      .filter(s => s.episodes.length > 0)
  }, [f.sections, filtre])

  const ajouter = async (e: { titre: string; url: string }) => {
    const ep = await source.ajouterEpisode(f.id, e)
    const episode = { id: ep.id, titre: ep.titre, titreAnglais: ep.titreAnglais, url: ep.url, noteId: null, notes: [] }
    const sectionsMaj = f.sections.some(s => s.titre === ep.section)
      ? f.sections.map(s => s.titre === ep.section ? { ...s, episodes: [...s.episodes, episode] } : s)
      : [...f.sections, { titre: ep.section, episodes: [episode] }]
    onMaj({ ...f, nbEpisodes: f.nbEpisodes + 1, sections: sectionsMaj })
  }

  const retirer = async () => {
    if (!window.confirm(`Retirer « ${f.titre} » de tes cours ? Tes notes restent où elles sont.`)) return
    try {
      await source.retirer(f.id)
      onRetiree(f.id)
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Impossible pour l\'instant.')
    }
  }

  return (
    <section id={`f-libre-${f.id}`} className="rounded-2xl mb-3 overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)', scrollMarginTop: 70 }}>
      <button onClick={() => setOuvert(o => !o)} className="w-full flex items-center gap-3 px-4 py-3 text-left">
        <ChevronDown size={16} style={{ color: 'var(--node-meta)', flexShrink: 0, transform: ouvert ? 'none' : 'rotate(-90deg)', transition: 'transform 0.2s' }} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold" style={{ color: 'var(--node-title)' }}>{f.titre}</span>
          <span className="block text-xs mt-0.5" style={{ color: 'var(--node-meta)' }}>
            {f.nbEpisodes} épisode{f.nbEpisodes > 1 ? 's' : ''}
            {f.nbNotes > 0 && <span style={{ color: VIOLET, fontWeight: 600 }}> · {f.nbNotes} note{f.nbNotes > 1 ? 's' : ''} de toi</span>}
            {devoirs.length > 0 && <span style={{ color: VIOLET, fontWeight: 600 }}> · {devoirs.length} devoir{devoirs.length > 1 ? 's' : ''}</span>}
          </span>
        </span>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: 'var(--float-border)', color: 'var(--node-meta)' }}>
          {LIBELLE_PLATEFORME[f.plateforme]}
        </span>
      </button>

      {ouvert && (
        <div style={{ borderTop: '1px solid var(--float-border)' }}>
          {f.url && (
            <a href={f.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 px-4 pt-2 text-xs hover:underline" style={{ color: 'var(--node-meta)' }}>
              Ouvrir sur {f.plateforme === 'autre' ? 'le site' : LIBELLE_PLATEFORME[f.plateforme]} <ExternalLink size={11} />
            </a>
          )}
          {f.nbEpisodes === 0 && !filtre && (
            <p className="px-4 pt-2 text-xs" style={{ color: 'var(--node-meta)' }}>
              {f.dossier ? 'Pas encore de note dans son dossier du Carnet.' : 'Pas encore d\'épisode : ajoute le premier.'}
            </p>
          )}
          {sections.map((s, i) => (
            <div key={s.titre ?? `sans-${i}`} className="px-4 py-2">
              {s.titre && <div className="text-xs font-semibold uppercase tracking-wide py-1.5" style={{ color: 'var(--node-meta)' }}>{s.titre}</div>}
              <ol className="flex flex-col">
                {s.episodes.map(e => (
                  <li key={e.id} className="py-1.5">
                    <div className="flex items-start gap-2">
                      {e.noteId ? (
                        <Link href={`/notes/${e.noteId}`} className="flex-1 min-w-0 text-sm hover:underline" style={{ color: 'var(--node-title)' }}>
                          {e.titre || 'Note sans titre'}
                          <span className="ml-2 text-xs font-semibold" style={{ color: VIOLET }}>ta note</span>
                        </Link>
                      ) : e.url ? (
                        <a href={e.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0 text-sm hover:underline" style={{ color: 'var(--node-title)' }}>
                          {e.titre}
                          <ExternalLink size={11} className="inline ml-1 align-baseline" style={{ color: 'var(--node-meta)' }} />
                        </a>
                      ) : (
                        <span className="flex-1 min-w-0 text-sm" style={{ color: 'var(--node-title)' }}>{e.titre}</span>
                      )}
                      {e.noteId && e.url && (
                        <a href={e.url} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir la vidéo" className="flex-shrink-0 pt-0.5" style={{ color: 'var(--node-meta)' }}>
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                    {e.titreAnglais && <div className="text-xs" style={{ color: 'var(--node-meta)' }}>{e.titreAnglais}</div>}
                    {e.notes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {e.notes.map(n => (
                          <Link key={n.id} href={`/notes/${n.id}`} className="text-xs px-2 py-0.5 rounded-full max-w-full truncate" style={{ background: `${VIOLET}18`, color: VIOLET, fontWeight: 600 }}>
                            {n.titre || 'Note sans titre'}
                          </Link>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ))}
          <DevoirsFormation devoirs={devoirs} rattachement={{ type: 'libre', coursLibreId: f.id, formation: f.titre }} source={sourceDevoir} />
          <div className="px-4 pb-3 pt-1 flex flex-wrap items-center justify-between gap-x-4">
            <AjouterEpisode onAjouter={ajouter} ouvertDefaut={nouvelle} />
            <button onClick={retirer} className="text-xs py-1.5 hover:underline" style={{ color: 'var(--node-meta)' }}>
              Retirer de mes cours
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function AjouterFormation({ source, onCreee }: { source: SourceLibres; onCreee: (f: FormationLibre) => void }) {
  const [ouvert, setOuvert] = useState(false)
  const [titre, setTitre] = useState('')
  const [plateforme, setPlateforme] = useState<PlateformeLibre>('youtube')
  const [url, setUrl] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const refTitre = useRef<HTMLInputElement>(null)
  useEffect(() => { if (ouvert) refTitre.current?.focus() }, [ouvert])

  const valider = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!titre.trim() || envoi) return
    setEnvoi(true); setErreur('')
    try {
      const f = await source.creer({ titre: titre.trim(), plateforme, url: url.trim() })
      onCreee(f)
      setTitre(''); setUrl(''); setOuvert(false)
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Impossible pour l\'instant.')
    } finally {
      setEnvoi(false)
    }
  }

  if (!ouvert) {
    return (
      <button onClick={() => setOuvert(true)} className="w-full flex items-center justify-center gap-1.5 text-sm font-semibold px-4 py-3 rounded-2xl mb-3"
        style={{ border: `1px dashed ${VIOLET}80`, color: VIOLET }}>
        <Plus size={15} /> Ajouter une formation
      </button>
    )
  }
  return (
    <form onSubmit={valider} aria-label="Ajouter une formation" className="rounded-2xl mb-3 px-4 py-3 flex flex-col gap-2.5" style={{ background: 'var(--node-bg)', border: `1px solid ${VIOLET}80` }}>
      <input ref={refTitre} value={titre} onChange={e => setTitre(e.target.value)} placeholder="Titre de la formation" aria-label="Titre de la formation" className={champ} style={styleChamp} />
      <div className="flex gap-1.5" role="radiogroup" aria-label="Plateforme">
        {PLATEFORMES_LIBRES.map(p => (
          <button key={p} type="button" role="radio" aria-checked={plateforme === p} onClick={() => setPlateforme(p)}
            className="text-xs font-semibold px-3 py-1.5 rounded-full"
            style={plateforme === p ? { background: VIOLET, color: '#fff' } : { border: '1px solid var(--node-border)', color: 'var(--node-meta)' }}>
            {LIBELLE_PLATEFORME[p]}
          </button>
        ))}
      </div>
      <input value={url} onChange={e => setUrl(e.target.value)} placeholder="Lien de la formation, facultatif" aria-label="Lien de la formation, facultatif" inputMode="url" className={champ} style={styleChamp} />
      {erreur && <p className="text-xs" style={{ color: '#DC2626' }}>{erreur}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={!titre.trim() || envoi} className="text-sm font-semibold px-4 py-2 rounded-lg text-white disabled:opacity-50" style={{ background: VIOLET }}>
          Créer
        </button>
        <button type="button" onClick={() => { setOuvert(false); setErreur('') }} className="text-sm px-3 py-2 rounded-lg" style={{ color: 'var(--node-meta)' }}>
          Annuler
        </button>
      </div>
    </form>
  )
}

export default function MesCours({ formations, formationsLibres = [], equipe = false, source = SOURCE_API, devoirs = [], sourceDevoir }: {
  formations: FormationCatalogue[]; formationsLibres?: FormationLibre[]; equipe?: boolean; source?: SourceLibres
  devoirs?: DevoirResume[]; sourceDevoir?: SourceDevoir
}) {
  const devoirsDe = (cle: string) => devoirs.filter(d => d.cle === cle)
  const [recherche, setRecherche] = useState('')
  const [hash, setHash] = useState('')
  const [libres, setLibres] = useState(formationsLibres)
  const [creee, setCreee] = useState<string | null>(null)
  useEffect(() => { setHash(window.location.hash.replace(/^#f-/, '')) }, [])
  useEffect(() => { setLibres(formationsLibres) }, [formationsLibres])

  const filtre = norm(recherche.trim())
  const avecNotes = formations.filter(f => f.nbNotes > 0)
  const autres = formations.filter(f => f.nbNotes === 0)
  const visibles = (liste: FormationCatalogue[]) => !filtre ? liste : liste.filter(f =>
    norm(f.titre).includes(filtre) || f.sections.some(s => s.lecons.some(l => norm(l.titre).includes(filtre) || l.notes.some(n => norm(n.titre).includes(filtre)))))
  const libresVisibles = !filtre ? libres : libres.filter(f =>
    norm(f.titre).includes(filtre) || f.sections.some(s => s.episodes.some(e => norm(e.titre).includes(filtre) || e.notes.some(n => norm(n.titre).includes(filtre)))))

  useEffect(() => {
    if (!hash) return
    const t = setTimeout(() => document.getElementById(`f-${hash}`)?.scrollIntoView({ block: 'start' }), 50)
    return () => clearTimeout(t)
  }, [hash])

  const ouvrir = (f: FormationCatalogue) => !!filtre || f.slug === hash

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="flex items-center gap-2 mb-1">
          <GraduationCap size={20} style={{ color: VIOLET }} />
          <h1 className="text-lg font-semibold" style={{ color: 'var(--node-title)' }}>Mes cours</h1>
        </div>
        <p className="text-sm mb-4" style={{ color: 'var(--node-meta)' }}>
          Les formations de l&apos;Académie, celles que tu suis ailleurs, et sous chaque leçon les notes que tu y as prises.
        </p>
        {equipe && (
          <Link href="/cours/liens" className="inline-block text-xs font-semibold px-3 py-1.5 rounded-full mb-4" style={{ background: `${VIOLET}18`, color: VIOLET }}>
            Équipe : valider les liens entre concepts et leçons
          </Link>
        )}

        <label className="flex items-center gap-2 px-3 py-2 rounded-xl mb-5" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
          <Search size={14} style={{ color: 'var(--node-meta)' }} />
          <input value={recherche} onChange={e => setRecherche(e.target.value)} aria-label="Chercher une leçon ou une note" placeholder="Chercher une leçon ou une note"
            className="flex-1 bg-transparent outline-none text-sm" style={{ color: 'var(--node-title)' }} />
        </label>

        {formations.length === 0 && (
          <p className="text-sm" style={{ color: 'var(--node-meta)' }}>Aucune formation publiée pour l&apos;instant.</p>
        )}

        {visibles(avecNotes).length > 0 && (
          <>
            <h2 className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: VIOLET }}>Là où tu as pris des notes</h2>
            {visibles(avecNotes).map(f => <Formation key={f.id} f={f} ouvertDefaut={ouvrir(f)} filtre={filtre} devoirs={devoirsDe(`academie:${f.slug}`)} sourceDevoir={sourceDevoir} />)}
          </>
        )}

        {visibles(autres).length > 0 && (
          <>
            <h2 className="text-xs font-semibold uppercase tracking-wide mt-6 mb-2" style={{ color: 'var(--node-meta)' }}>
              {avecNotes.length > 0 ? 'Les autres formations' : 'Les formations'}
            </h2>
            {visibles(autres).map(f => <Formation key={f.id} f={f} ouvertDefaut={ouvrir(f)} filtre={filtre} devoirs={devoirsDe(`academie:${f.slug}`)} sourceDevoir={sourceDevoir} />)}
          </>
        )}

        {(!filtre || libresVisibles.length > 0) && (
          <section id="libres" aria-label="Tes formations hors Académie" style={{ scrollMarginTop: 70 }}>
            <h2 className="text-xs font-semibold uppercase tracking-wide mt-6 mb-1" style={{ color: 'var(--node-meta)' }}>Tes formations hors Académie</h2>
            <p className="text-xs mb-2" style={{ color: 'var(--node-meta)' }}>YouTube, Skool ou ailleurs : tes notes rangées par épisode.</p>
            {libresVisibles.map(f => (
              <FormationLibrePanneau key={f.id} f={f} ouvertDefaut={!!filtre || f.id === creee || hash === `libre-${f.id}`} nouvelle={f.id === creee} filtre={filtre} source={source}
                devoirs={devoirsDe(`libre:${f.id}`)} sourceDevoir={sourceDevoir}
                onMaj={maj => setLibres(l => l.map(x => x.id === maj.id ? maj : x))}
                onRetiree={id => setLibres(l => l.filter(x => x.id !== id))} />
            ))}
            {!filtre && <AjouterFormation source={source} onCreee={f => { setLibres(l => [...l, f]); setCreee(f.id) }} />}
          </section>
        )}
      </div>
    </div>
  )
}
