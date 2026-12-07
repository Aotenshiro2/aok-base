'use client'

// Le journal du jour (04/12/2026, modèle : le journal Notion d'Adrien). Un
// calendrier en mois ou en semaine ; chaque jour liste les marchés étudiés,
// chacun avec sa case « Complété » ; un clic sur un marché ouvre l'analyse
// top-down du jour : un bandeau de couleur par UT, de la plus grande à la plus
// petite, ses captures et ses lignes, puis « Sans UT ». Surfaces et teintes :
// celles de Mes trades (piste « feuille, cartes et couleur »).
//
// L'étude de prix (06/12/2026) se greffe sur les mêmes gestes : elle se lance
// depuis le panneau de droite (vide, ou l'analyse d'un marché), apparaît dans
// la case de son jour, et s'ouvre au même endroit que l'analyse (EtudePrix.tsx).

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, ExternalLink, NotebookPen, X } from 'lucide-react'
import {
  SANS_MARCHE, decalerJour, joursDeLaSemaine, semainesDuMois,
  type AnalyseJour, type GroupeAnalyse, type MarcheDuJour,
} from '@/lib/journal-du-jour-pur'
import { FOCUS, SURFACE } from '@/components/mes-trades/commun'
import AnnoterCapture from '@/components/annotation/AnnoterCapture'
import { marcheSaisi, type EtudeResume } from '@/lib/etude-prix-pur'
import PanneauEtude, { SOURCE_ETUDE_API, type SourceEtude } from './EtudePrix'

export interface DonneesCalendrier {
  jours: { jour: string; marches: MarcheDuJour[] }[]
  /** Les études de prix de la période (absent : aucune). */
  etudes?: EtudeResume[]
  completes: Record<string, string[]>
  completeDisponible: boolean
  rangementDisponible: boolean
}

export interface DonneesAnalyse {
  analyse: AnalyseJour
  completes: string[]
  completeDisponible: boolean
  rangementDisponible: boolean
}

/** Pour l'aperçu sur données fictives : on lit ici au lieu d'appeler l'API. */
export interface Source {
  calendrier: (depuis: string, jusqu: string) => Promise<DonneesCalendrier>
  analyse: (jour: string, marche: string) => Promise<DonneesAnalyse>
  cocher: (jour: string, marche: string, complete: boolean) => Promise<string[] | 'indisponible'>
}

const SOURCE_API: Source = {
  async calendrier(depuis, jusqu) {
    const r = await fetch(`/api/journal/jour?depuis=${depuis}&jusqu=${jusqu}`)
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  },
  async analyse(jour, marche) {
    const r = await fetch(`/api/journal/jour?jour=${jour}&marche=${encodeURIComponent(marche)}`)
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  },
  async cocher(jour, marche, complete) {
    const r = await fetch('/api/journal/jour', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jour, marche, complete }),
    })
    if (r.status === 503) return 'indisponible'
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return (await r.json()).marches as string[]
  },
}

const JOURS_COURTS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const NOMS_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

function titreJour(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number)
  const dow = new Date(Date.UTC(a, m - 1, j)).getUTCDay()
  return `${NOMS_JOURS[dow]} ${j} ${MOIS[m - 1]} ${a}`
}

/** Le texte d'un bloc (HTML du Carnet) en texte simple, sans balise. */
function texteSimple(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n').trim()
}

function CaseComplete({ coche, disponible, onChange, libelle }: { coche: boolean; disponible: boolean; onChange: (v: boolean) => void; libelle: string }) {
  return (
    <label
      className={`inline-flex items-center gap-1.5 text-[11.5px] ${disponible ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
      style={{ color: 'var(--node-meta)' }}
      title={disponible ? libelle : 'La case « Complété » n\'est pas encore disponible.'}
      onClick={e => e.stopPropagation()}
    >
      <input type="checkbox" checked={coche} disabled={!disponible} onChange={e => onChange(e.target.checked)}
        className="size-3.5 accent-[var(--trade-bleu)]" aria-label={libelle} />
      Complété
    </label>
  )
}

export default function JournalDuJour({ aujourdhui, source = SOURCE_API, sourceEtude = SOURCE_ETUDE_API, ouvrir, ouvrirEtude }: {
  /** Le jour de Paris (AAAA-MM-JJ) calculé côté serveur. */
  aujourdhui: string
  source?: Source
  sourceEtude?: SourceEtude
  /** Ouvre d'emblée l'analyse de ce jour et de ce marché (aperçu). */
  ouvrir?: { jour: string; marche: string }
  /** Ouvre d'emblée cette étude de prix (aperçu). */
  ouvrirEtude?: string
}) {
  const [vue, setVue] = useState<'mois' | 'semaine'>('mois')
  const [ancre, setAncre] = useState(ouvrir?.jour ?? aujourdhui)
  const [donnees, setDonnees] = useState<DonneesCalendrier | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [choix, setChoix] = useState<{ jour: string; marche: string } | null>(ouvrir ?? null)
  const [analyse, setAnalyse] = useState<DonneesAnalyse | null>(null)
  const [etudeId, setEtudeId] = useState<string | null>(ouvrirEtude ?? null)
  const [relire, setRelire] = useState(0)
  const [lancement, setLancement] = useState(false)

  const semaines = useMemo(() => (vue === 'mois' ? semainesDuMois(ancre) : [joursDeLaSemaine(ancre)]), [vue, ancre])
  const depuis = semaines[0][0]
  const jusqu = semaines[semaines.length - 1][6]

  useEffect(() => {
    let vivant = true
    setErreur(null)
    source.calendrier(depuis, jusqu).then(d => { if (vivant) setDonnees(d) }, (e: unknown) => {
      if (vivant) setErreur(e instanceof Error ? e.message : 'Lecture impossible')
    })
    return () => { vivant = false }
  }, [source, depuis, jusqu, relire])

  useEffect(() => {
    if (!choix) { setAnalyse(null); return }
    let vivant = true
    source.analyse(choix.jour, choix.marche).then(a => { if (vivant) setAnalyse(a) }, () => { if (vivant) setAnalyse(null) })
    return () => { vivant = false }
  }, [source, choix])

  const parJour = useMemo(() => new Map((donnees?.jours ?? []).map(j => [j.jour, j.marches])), [donnees])
  const etudesParJour = useMemo(() => {
    const m = new Map<string, EtudeResume[]>()
    for (const e of donnees?.etudes ?? []) m.set(e.jour, [...(m.get(e.jour) ?? []), e])
    return m
  }, [donnees])

  const choisirMarche = (c: { jour: string; marche: string }) => { setEtudeId(null); setChoix(c) }
  const ouvrirUneEtude = (id: string) => { setChoix(null); setEtudeId(id) }
  /** Lance (ou rouvre) l'étude de prix d'un jour, pour un marché ou sans. */
  const lancerEtude = useCallback(async (jour: string, marche: string | null) => {
    setLancement(true)
    try {
      const e = await sourceEtude.lancer(jour, marche)
      setChoix(null)
      setEtudeId(e.id)
      setRelire(x => x + 1)
    } catch {
      setErreur('L\'étude de prix n\'a pas pu être lancée.')
    } finally {
      setLancement(false)
    }
  }, [sourceEtude])
  const majResume = useCallback((r: EtudeResume) => {
    setDonnees(d => (d ? { ...d, etudes: (d.etudes ?? []).map(e => (e.id === r.id ? r : e)) } : d))
  }, [])

  const cocher = useCallback(async (jour: string, marche: string, complete: boolean) => {
    try {
      const r = await source.cocher(jour, marche, complete)
      if (r === 'indisponible') {
        setDonnees(d => (d ? { ...d, completeDisponible: false } : d))
        return
      }
      setDonnees(d => (d ? { ...d, completes: { ...d.completes, [jour]: r } } : d))
      setAnalyse(a => (a && a.analyse.jour === jour ? { ...a, completes: r } : a))
    } catch {
      setErreur('La case n\'a pas pu être enregistrée.')
    }
  }, [source])

  const pas = vue === 'mois' ? null : 7
  const precedent = () => setAncre(a => (pas ? decalerJour(a, -pas) : decalerJour(`${a.slice(0, 7)}-01`, -1)))
  // Le 28 plus 7 jours tombe toujours dans le mois suivant.
  const suivant = () => setAncre(a => (pas ? decalerJour(a, pas) : `${decalerJour(`${a.slice(0, 7)}-28`, 7).slice(0, 7)}-01`))
  const [am, mm] = [Number(ancre.slice(0, 4)), Number(ancre.slice(5, 7))]
  const titre = vue === 'mois' ? `${MOIS[mm - 1]} ${am}` : `Semaine du ${titreJour(semaines[0][0])}`
  const completeDisponible = donnees?.completeDisponible ?? true

  return (
    <div className="mx-auto grid w-full max-w-[1400px] gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="grid content-start gap-3 self-start rounded-2xl p-3" style={SURFACE} aria-label="Calendrier du journal">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button type="button" onClick={precedent} aria-label="Période précédente"
              className={`grid size-8 cursor-pointer place-items-center rounded-full hover:bg-[var(--case-bg)] ${FOCUS}`} style={{ color: 'var(--node-title)' }}>
              <ChevronLeft size={16} />
            </button>
            <h2 className="min-w-[12rem] text-center text-[15px] font-semibold first-letter:uppercase" style={{ color: 'var(--node-title)' }}>{titre}</h2>
            <button type="button" onClick={suivant} aria-label="Période suivante"
              className={`grid size-8 cursor-pointer place-items-center rounded-full hover:bg-[var(--case-bg)] ${FOCUS}`} style={{ color: 'var(--node-title)' }}>
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="flex items-center gap-1 rounded-full p-0.5" style={{ background: 'var(--case-bg)' }} role="tablist" aria-label="Vue">
            {(['mois', 'semaine'] as const).map(v => (
              <button key={v} type="button" role="tab" aria-selected={vue === v} onClick={() => setVue(v)}
                className={`cursor-pointer rounded-full px-3 py-1 text-[12.5px] font-medium ${FOCUS}`}
                style={vue === v ? { ...SURFACE, color: 'var(--node-title)' } : { color: 'var(--node-meta)' }}>
                {v === 'mois' ? 'Mois' : 'Semaine'}
              </button>
            ))}
            <button type="button" onClick={() => setAncre(aujourdhui)}
              className={`cursor-pointer rounded-full px-3 py-1 text-[12.5px] ${FOCUS}`} style={{ color: 'var(--node-meta)' }}>
              Aujourd&apos;hui
            </button>
          </div>
        </div>

        {erreur && <p className="text-[12.5px]" style={{ color: 'var(--trade-rouge)' }}>{erreur}</p>}
        {donnees && !donnees.completeDisponible && (
          <p className="text-[12px]" style={{ color: 'var(--node-meta)' }}>La case « Complété » n&apos;est pas encore disponible : elle est grisée.</p>
        )}

        <div className="grid grid-cols-7 gap-1.5">
          {JOURS_COURTS.map(j => (
            <div key={j} className="px-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--node-meta)' }}>{j}</div>
          ))}
          {semaines.flat().map(jour => {
            const horsMois = vue === 'mois' && jour.slice(0, 7) !== ancre.slice(0, 7)
            const marches = parJour.get(jour) ?? []
            const completes = donnees?.completes[jour] ?? []
            return (
              <div key={jour}
                className={`grid content-start gap-1 rounded-xl p-1.5 ${vue === 'semaine' ? 'min-h-[220px]' : 'min-h-[92px]'}`}
                style={{ background: 'var(--case-bg)', opacity: horsMois ? 0.45 : 1, outline: jour === aujourdhui ? '2px solid var(--trade-bleu)' : undefined }}>
                <span className="text-[11.5px] font-semibold" style={{ color: 'var(--node-title)' }}>{Number(jour.slice(8))}</span>
                {(etudesParJour.get(jour) ?? []).map(e => (
                  <button key={e.id} type="button" onClick={() => ouvrirUneEtude(e.id)}
                    className={`grid min-w-0 cursor-pointer gap-0.5 overflow-hidden rounded-lg px-1.5 py-1 text-left ${FOCUS}`}
                    style={{ ...SURFACE, borderLeft: '3px solid var(--trade-violet)', outline: etudeId === e.id ? '2px solid var(--trade-bleu)' : undefined }}
                    title={`Étude de prix${e.marche ? ` ${e.marche}` : ''} : ${e.remplies} bloc(s) rempli(s) sur ${e.total}`}>
                    <span className="truncate text-[12px] font-semibold" style={{ color: 'var(--node-title)' }}>Étude de prix</span>
                    <span className="truncate text-[11px]" style={{ color: 'var(--node-meta)' }}>{e.marche ? `${e.marche} · ` : ''}{e.remplies}/{e.total}</span>
                  </button>
                ))}
                {marches.map(m => {
                  const actif = choix?.jour === jour && choix.marche === m.marche
                  return (
                    <div key={m.marche} role="button" tabIndex={0}
                      onClick={() => choisirMarche({ jour, marche: m.marche })}
                      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisirMarche({ jour, marche: m.marche }) } }}
                      className={`grid cursor-pointer gap-0.5 rounded-lg px-1.5 py-1 ${FOCUS}`}
                      style={{ ...SURFACE, outline: actif ? '2px solid var(--trade-bleu)' : undefined }}
                      title={`${m.captures} capture(s), ${m.textes} texte(s), ${m.notes} note(s)`}>
                      <span className="truncate text-[12px] font-semibold" style={{ color: 'var(--node-title)' }}>{m.marche}</span>
                      <CaseComplete coche={completes.includes(m.marche)} disponible={completeDisponible}
                        libelle={`${m.marche} complété le ${titreJour(jour)}`}
                        onChange={v => cocher(jour, m.marche, v)} />
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </section>

      <section className="grid content-start gap-3" aria-label="Analyse top-down">
        {etudeId && (
          <PanneauEtude id={etudeId} source={sourceEtude} fermer={() => setEtudeId(null)} majResume={majResume} />
        )}
        {!choix && !etudeId && (
          <div className="grid gap-4 rounded-2xl p-6 text-[13.5px]" style={{ ...SURFACE, color: 'var(--node-meta)' }}>
            <p>Choisis un jour et un marché dans le calendrier : son analyse top-down s&apos;ouvre ici, de la plus grande UT à la plus petite.</p>
            <LancerEtude jour={aujourdhui} occupe={lancement} lancer={lancerEtude} />
          </div>
        )}
        {choix && (
          <PanneauAnalyse choix={choix} donnees={analyse} fermer={() => setChoix(null)}
            completeDisponible={analyse?.completeDisponible ?? completeDisponible}
            cocher={v => cocher(choix.jour, choix.marche, v)}
            lancerEtude={() => lancerEtude(choix.jour, choix.marche === SANS_MARCHE ? null : choix.marche)} occupe={lancement} />
        )}
      </section>
    </div>
  )
}

/**
 * Le geste de départ de l'étude de prix, sous la phrase du panneau vide : un
 * marché facultatif et un bouton. L'étude s'ouvre aussitôt, ses 7 blocs prêts.
 */
function LancerEtude({ jour, occupe, lancer }: { jour: string; occupe: boolean; lancer: (jour: string, marche: string | null) => void }) {
  const [marche, setMarche] = useState('')
  const lu = marcheSaisi(marche)
  const illisible = !!marche.trim() && !lu
  return (
    <form className="grid gap-2 border-t pt-4" style={{ borderColor: 'var(--node-border)' }}
      onSubmit={e => { e.preventDefault(); if (!illisible && !occupe) lancer(jour, lu) }}>
      <p>
        Ou prépare ta semaine : l&apos;étude de prix pose les 7 blocs dans l&apos;ordre, du 3M à l&apos;Intraday Session.
        Une capture et une phrase par bloc.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input value={marche} onChange={e => setMarche(e.target.value)} placeholder="Marché (facultatif), ex. NQ" maxLength={24}
          aria-label="Marché de l'étude, facultatif" aria-invalid={illisible}
          className={`w-[13rem] rounded-full px-3 py-1.5 text-[13px] ${FOCUS}`}
          style={{ background: 'var(--case-bg)', color: 'var(--node-title)', border: `1px solid ${illisible ? 'var(--trade-rouge)' : 'transparent'}` }} />
        <button type="submit" disabled={occupe || illisible}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`}
          style={{ background: 'var(--trade-bleu)', color: 'white' }}>
          <NotebookPen size={14} /> Lancer l&apos;étude de prix
        </button>
      </div>
    </form>
  )
}

function PanneauAnalyse({ choix, donnees, fermer, completeDisponible, cocher, lancerEtude, occupe }: {
  choix: { jour: string; marche: string }
  donnees: DonneesAnalyse | null
  fermer: () => void
  completeDisponible: boolean
  cocher: (v: boolean) => void
  lancerEtude: () => void
  occupe: boolean
}) {
  const prete = donnees && donnees.analyse.jour === choix.jour && donnees.analyse.marche === choix.marche
  return (
    <article className="grid gap-3 rounded-2xl p-4" style={SURFACE}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[12px] first-letter:uppercase" style={{ color: 'var(--node-meta)' }}>{titreJour(choix.jour)}</p>
          <h2 className="text-[20px] font-semibold" style={{ color: 'var(--node-title)' }}>{choix.marche}</h2>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={lancerEtude} disabled={occupe}
            title={`Les 7 blocs de l'étude de prix du ${titreJour(choix.jour)}, prêts à remplir`}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium disabled:opacity-60 ${FOCUS}`}
            style={{ background: 'var(--case-bg)', color: 'var(--node-title)' }}>
            <NotebookPen size={13} /> Étude de prix
          </button>
          <CaseComplete coche={!!prete && donnees.completes.includes(choix.marche)} disponible={completeDisponible}
            libelle={`${choix.marche} complété`} onChange={cocher} />
          <button type="button" onClick={fermer} aria-label="Fermer l'analyse"
            className={`grid size-7 cursor-pointer place-items-center rounded-full hover:bg-[var(--case-bg)] ${FOCUS}`} style={{ color: 'var(--node-meta)' }}>
            <X size={15} />
          </button>
        </div>
      </header>

      {!prete && <p className="text-[13px]" style={{ color: 'var(--node-meta)' }}>Lecture de l&apos;analyse…</p>}
      {prete && !donnees.rangementDisponible && (
        <p className="text-[12px]" style={{ color: 'var(--node-meta)' }}>
          Le rangement par UT n&apos;est pas encore gardé par le Journal : les captures restent dans « Sans UT ».
        </p>
      )}
      {prete && donnees.analyse.groupes.length === 0 && (
        <p className="text-[13px]" style={{ color: 'var(--node-meta)' }}>Rien pour ce marché ce jour-là.</p>
      )}
      {prete && donnees.analyse.groupes.map(g => <BandeauUT key={g.cle || 'sans'} groupe={g} />)}

      {prete && donnees.analyse.notes.length > 0 && (
        <footer className="grid gap-1 border-t pt-3" style={{ borderColor: 'var(--node-border)' }}>
          <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--node-meta)' }}>
            {donnees.analyse.notes.length > 1 ? 'Les notes complètes' : 'La note complète'}
          </span>
          {donnees.analyse.notes.map(n => (
            <Link key={n.id} href={`/notes/${encodeURIComponent(n.id)}`}
              className={`inline-flex items-center gap-1.5 text-[13px] hover:underline ${FOCUS}`} style={{ color: 'var(--trade-bleu)' }}>
              <ExternalLink size={13} /> {n.title || 'Note sans titre'}
            </Link>
          ))}
        </footer>
      )}
    </article>
  )
}

function BandeauUT({ groupe }: { groupe: GroupeAnalyse }) {
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2 rounded-lg px-3 py-1.5"
        style={{ background: `color-mix(in srgb, ${groupe.couleur} 20%, transparent)`, borderLeft: `4px solid ${groupe.couleur}` }}>
        <span className="text-[13.5px] font-semibold" style={{ color: 'var(--node-title)' }}>{groupe.nom}</span>
        {groupe.etapes.map(e => (
          <span key={e} className="rounded-full px-2 py-px text-[11px]" style={{ background: 'var(--case-bg)', color: 'var(--node-meta)' }}>{e}</span>
        ))}
        <span className="ml-auto text-[11px]" style={{ color: 'var(--node-meta)' }}>
          {groupe.images.length} capture{groupe.images.length > 1 ? 's' : ''}
        </span>
      </div>
      {groupe.textes.map(t => (
        <p key={t.id} className="whitespace-pre-line px-1 text-[13.5px] leading-relaxed" style={{ color: 'var(--node-title)' }}>{texteSimple(t.content)}</p>
      ))}
      {groupe.images.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {groupe.images.map(i => (
            <figure key={i.id} className="grid gap-1">
              <div className="relative">
                <a href={i.content} target="_blank" rel="noreferrer" className={`block ${FOCUS}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.content} alt={i.legende ?? `Capture ${groupe.nom}`} loading="lazy"
                    className="w-full rounded-lg object-cover" style={{ border: '1px solid var(--node-border)' }} />
                </a>
                <AnnoterCapture src={i.content} />
              </div>
              {i.legende && <figcaption className="text-[11px]" style={{ color: 'var(--node-meta)' }}>{i.legende}</figcaption>}
            </figure>
          ))}
        </div>
      )}
    </div>
  )
}
