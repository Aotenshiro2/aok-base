'use client'

// La série de backtest d'un concept (07/12/2026, lot 2) : la façon de Brice de
// backtester dans Notion, en table d'étude. En haut le concept, l'épisode de
// formation et les « Notes : » du cours ; puis la série, UNE IMAGE = UNE
// JOURNÉE, numérotée, avec un verdict court sous l'image (« No trade »,
// « Pas d'opportunité ») et un lien TradingView facultatif. Une journée neuve
// se crée en collant la capture (Ctrl+V) n'importe où sur la page. Variante :
// les mêmes journées sur une seconde unité (5 min puis 1 min), vues l'une,
// l'autre ou côte à côte, et un commentaire qui compare. Pas de score.
// Chaque capture rejoint la galerie du concept (tag du concept posé côté serveur).
// Logique pure : src/lib/backtest-pur.ts.

import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, ImagePlus, Images, Plus, X } from 'lucide-react'
import {
  CAPTURES_MAX_JOUR, UNITES, UNITE_VARIANTE_DEFAUT, VERDICTS_PROPOSES, nomCaptureBacktest, prochainJour,
  type CaseJour, type ChampJour, type Serie,
} from '@/lib/backtest-pur'
import { preparerImage } from '@/components/journal-du-jour/EtudePrix'
import { ChampEnregistre, OuvrirLien } from '@/components/cours/Devoir'
import { FOCUS, SURFACE } from '@/components/mes-trades/commun'
import AnnoterCapture from '@/components/annotation/AnnoterCapture'

const ACCENT = '#8B5CF6'

/** Les gestes de la série ; l'aperçu sur données fictives en passe une autre. */
export interface SourceSerie {
  creer: (tagId: string) => Promise<Serie>
  lire: (id: string) => Promise<Serie>
  titre: (id: string, titre: string) => Promise<Serie>
  unites: (id: string, unites: string[]) => Promise<Serie>
  texte: (id: string, bloc: string, texte: string) => Promise<Serie>
  champ: (id: string, jour: number, unite: 0 | 1, champ: ChampJour, texte: string) => Promise<Serie>
  /** jour null : une journée neuve après la dernière. */
  capture: (id: string, jour: number | null, unite: 0 | 1, fichier: Blob) => Promise<Serie | 'plein'>
  retirer: (id: string, bloc: string) => Promise<Serie>
}

const URL_API = '/api/concepts/backtest'

async function lireReponse(r: Response): Promise<Serie> {
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(typeof j?.error === 'string' ? j.error : `HTTP ${r.status}`)
  return j.serie as Serie
}

const patch = (corps: Record<string, unknown>) => fetch(URL_API, {
  method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
})

export const SOURCE_SERIE_API: SourceSerie = {
  async creer(tagId) {
    return lireReponse(await fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tagId }) }))
  },
  async lire(id) { return lireReponse(await fetch(`${URL_API}?id=${encodeURIComponent(id)}`)) },
  async titre(id, titre) { return lireReponse(await patch({ id, titre })) },
  async unites(id, unites) { return lireReponse(await patch({ id, unites })) },
  async texte(id, bloc, texte) { return lireReponse(await patch({ id, bloc, texte })) },
  async champ(id, jour, unite, champ, texte) { return lireReponse(await patch({ id, jour, unite, champ, texte })) },
  async capture(id, jour, unite, fichier) {
    const { dataUrl, mime } = await preparerImage(fichier)
    // Le même envoi que les images des notes (stockage « extension-images » du membre).
    const envoi = await fetch(`/api/notes/${encodeURIComponent(id)}/messages/upload`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl: dataUrl, path: nomCaptureBacktest(jour ?? 0, unite, Date.now(), mime) }),
    })
    if (!envoi.ok) throw new Error(envoi.status === 413 ? 'Image trop lourde.' : `HTTP ${envoi.status}`)
    const { url } = await envoi.json()
    const r = await patch({ id, jour, unite, capture: url })
    if (r.status === 409) return 'plein'
    return lireReponse(r)
  },
  async retirer(id, bloc) {
    return lireReponse(await fetch(`${URL_API}?id=${encodeURIComponent(id)}&bloc=${encodeURIComponent(bloc)}`, { method: 'DELETE' }))
  },
}

type EtatEnvoi = '' | 'envoi' | 'erreur' | 'plein'

function LigneEnvoi({ etat }: { etat: EtatEnvoi }) {
  if (!etat) return null
  return (
    <p className="text-[11.5px]" style={{ color: etat === 'erreur' ? 'var(--trade-rouge)' : 'var(--node-meta)' }} aria-live="polite">
      {etat === 'envoi' && 'Envoi de la capture…'}
      {etat === 'erreur' && 'Pas enregistré : réessaie.'}
      {etat === 'plein' && `${CAPTURES_MAX_JOUR} captures au plus par journée.`}
    </p>
  )
}

/** Les images d'un collage (Ctrl+V), vide s'il n'y en a pas. */
const imagesCollees = (ev: ClipboardEvent<HTMLElement>) => [...ev.clipboardData.files].filter(f => f.type.startsWith('image/'))

/** L'unité affichée : la première, la variante, ou les deux côte à côte. */
export type VueSerie = 0 | 1 | 'cote'
type Vue = VueSerie

export default function SerieBacktest({ initial, source = SOURCE_SERIE_API, retour, vueInitiale = 0 }: {
  initial: Serie
  source?: SourceSerie
  /** La page du concept. */
  retour: string
  vueInitiale?: VueSerie
}) {
  const [serie, setSerie] = useState(initial)
  const [vue, setVue] = useState<Vue>(vueInitiale)
  const [etatNouvelle, setEtatNouvelle] = useState<EtatEnvoi>('')
  const [etatUnites, setEtatUnites] = useState<'' | 'erreur'>('')
  const champNouvelle = useRef<HTMLInputElement>(null)
  useEffect(() => { setSerie(initial) }, [initial])

  const deux = serie.unites.length === 2
  const vueSure: Vue = deux ? vue : 0
  const uniteNouvelle: 0 | 1 = vueSure === 1 ? 1 : 0
  const suivant = prochainJour(serie)

  const ecrire = useCallback(async (geste: Promise<Serie>) => { setSerie(await geste) }, [])

  const unites = async (u: string[]) => {
    setEtatUnites('')
    try { setSerie(await source.unites(serie.id, u)) } catch { setEtatUnites('erreur') }
  }

  /** Une journée neuve, une capture par image collée ou choisie. */
  const nouvelles = useCallback(async (fichiers: Blob[]) => {
    if (!fichiers.length) return
    setEtatNouvelle('envoi')
    try {
      let dernier: Serie | null = null
      for (const f of fichiers) {
        const r = await source.capture(serie.id, null, uniteNouvelle, f)
        if (r === 'plein') { setEtatNouvelle('plein'); break }
        dernier = r
        setSerie(r)
      }
      if (dernier) setEtatNouvelle('')
    } catch {
      setEtatNouvelle('erreur')
    }
  }, [serie.id, source, uniteNouvelle])

  // Coller une image n'importe où sur la page (hors d'une journée) = une journée neuve.
  const coller = (ev: ClipboardEvent<HTMLElement>) => {
    const images = imagesCollees(ev)
    if (!images.length) return
    ev.preventDefault()
    void nouvelles(images)
  }

  const selectStyle = { background: 'var(--case-bg)', color: 'var(--node-title)', border: '1px solid var(--node-border)' }
  const nomUnite = (u: 0 | 1) => serie.unites[u] ?? UNITE_VARIANTE_DEFAUT
  const variantePossible = UNITES.find(x => x !== serie.unites[0] && x === UNITE_VARIANTE_DEFAUT) ?? UNITES.find(x => x !== serie.unites[0])!

  return (
    <div className="flex-1 overflow-y-auto" onPaste={coller}>
      <article className="mx-auto grid max-w-5xl gap-6 px-4 py-6" aria-label="Série de backtest">
        <header className="grid gap-3">
          <Link href={retour} className={`inline-flex w-fit items-center gap-1.5 text-[12.5px] hover:underline ${FOCUS}`} style={{ color: 'var(--node-meta)' }}>
            <ArrowLeft size={13} /> {serie.concept}
          </Link>
          <p className="text-[11.5px] font-semibold uppercase tracking-wide" style={{ color: ACCENT }}>Backtest</p>
          <ChampEnregistre valeur={serie.titre} vide={false} multiligne titre rows={1} label="Titre de la série" placeholder="Titre de la série"
            className="text-[22px] font-semibold leading-tight" style={{ background: 'transparent', padding: '2px 0' }}
            enregistrer={v => ecrire(source.titre(serie.id, v))} />
          <div className="grid gap-2 sm:grid-cols-2">
            <ChampEnregistre valeur={serie.episode.texte} label="Épisode de formation, facultatif" placeholder="Épisode de formation, facultatif"
              className="text-[13px]" enregistrer={v => ecrire(source.texte(serie.id, 'episode', v))} />
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <ChampEnregistre valeur={serie.video.texte} lien label="Lien de l'épisode, facultatif" placeholder="Lien de l'épisode, facultatif"
                  className="text-[13px]" enregistrer={v => ecrire(source.texte(serie.id, 'video', v))} />
              </div>
              <OuvrirLien url={serie.video.texte} label="Ouvrir l'épisode" />
            </div>
          </div>
          <ChampEnregistre valeur={serie.notes.texte} multiligne rows={3} label="Notes du concept"
            placeholder="Notes : horaires, caractéristiques, règles du concept."
            className="text-[13.5px]" enregistrer={v => ecrire(source.texte(serie.id, 'notes', v))} />
          {serie.capturesNotes.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Images des notes du concept">
              {serie.capturesNotes.map((x, i) => (
                <figure key={x.id} className="grid gap-1">
                  <a href={x.url} target="_blank" rel="noreferrer" className={FOCUS}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={x.url} alt={x.legende || `Image des notes ${i + 1}`} loading="lazy"
                      className="w-full rounded-lg object-cover" style={{ border: '1px solid var(--node-border)' }} />
                  </a>
                  {x.legende && <figcaption className="text-[12px] whitespace-pre-line" style={{ color: 'var(--node-meta)' }}>{x.legende}</figcaption>}
                </figure>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px]" style={{ color: 'var(--node-meta)' }}>
            <label className="flex items-center gap-2">
              Unité
              <select value={serie.unites[0]} onChange={ev => unites(deux ? [ev.target.value, serie.unites[1]] : [ev.target.value])}
                className={`rounded-lg px-2 py-1 text-[12.5px] ${FOCUS}`} style={selectStyle}>
                {UNITES.filter(u => !deux || u !== serie.unites[1]).map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </label>
            {deux ? (
              <>
                <label className="flex items-center gap-2">
                  Mêmes journées en
                  <select value={serie.unites[1]} onChange={ev => unites([serie.unites[0], ev.target.value])}
                    className={`rounded-lg px-2 py-1 text-[12.5px] ${FOCUS}`} style={selectStyle}>
                    {UNITES.filter(u => u !== serie.unites[0]).map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </label>
                <button type="button" onClick={() => { setVue(0); void unites([serie.unites[0]]) }}
                  className={`cursor-pointer rounded-lg px-2 py-1 hover:underline ${FOCUS}`}>
                  Garder une seule unité
                </button>
              </>
            ) : (
              <button type="button" onClick={() => unites([serie.unites[0], variantePossible])}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 hover:underline ${FOCUS}`} style={{ color: 'var(--trade-bleu)' }}>
                <Plus size={13} /> Loguer les mêmes journées en {variantePossible}
              </button>
            )}
            {etatUnites === 'erreur' && <span style={{ color: 'var(--trade-rouge)' }}>Pas enregistré : réessaie.</span>}
          </div>
        </header>

        <section className="grid gap-3" aria-label="La série">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold" style={{ color: 'var(--node-title)' }}>
              {serie.jours.length === 0 ? 'La série' : `${serie.jours.length} journée${serie.jours.length > 1 ? 's' : ''}`}
            </h2>
            {deux && (
              <div role="tablist" aria-label="Unité affichée" className="inline-flex rounded-lg p-0.5 text-[12.5px]" style={{ background: 'var(--case-bg)' }}>
                {([0, 1, 'cote'] as Vue[]).map(v => {
                  const actif = vueSure === v
                  return (
                    <button key={String(v)} type="button" role="tab" aria-selected={actif} onClick={() => setVue(v)}
                      className={`cursor-pointer rounded-md px-3 py-1 ${FOCUS}`}
                      style={actif ? { ...SURFACE, color: 'var(--node-title)', fontWeight: 600 } : { color: 'var(--node-meta)' }}>
                      {v === 'cote' ? 'Côte à côte' : nomUnite(v)}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {serie.jours.length > 0 && (
            <ol className={`grid gap-4 ${vueSure === 'cote' ? '' : 'sm:grid-cols-2'}`}>
              {serie.jours.map(j => (
                <li key={j.numero} className="grid gap-2" aria-label={`Journée ${j.numero}`}>
                  {vueSure === 'cote' ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {([0, 1] as const).map(u => (
                        <CarteJour key={u} serie={serie} jour={j.numero} u={u} c={j.cases[u]} unite={nomUnite(u)} avecUnite
                          source={source} appliquer={setSerie} />
                      ))}
                    </div>
                  ) : (
                    <CarteJour serie={serie} jour={j.numero} u={vueSure} c={j.cases[vueSure]} unite={nomUnite(vueSure)} avecUnite={deux}
                      source={source} appliquer={setSerie} />
                  )}
                </li>
              ))}
            </ol>
          )}

          {suivant !== null && (
            <div className="grid gap-1">
              <button type="button" onClick={() => champNouvelle.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-4 ${serie.jours.length ? 'py-5' : 'py-10'} text-[13px] ${FOCUS}`}
                style={{ border: '1.5px dashed var(--node-border)', color: 'var(--node-meta)' }}>
                <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--node-title)' }}>
                  <ImagePlus size={16} /> Journée {suivant}{deux ? `, ${nomUnite(uniteNouvelle)}` : ''}
                </span>
                <span>Colle la capture (Ctrl+V) n&apos;importe où sur la page, ou clique pour la choisir.</span>
                {serie.jours.length === 0 && <span>Une image = une journée. Garde aussi les jours sans trade : c&apos;est le volume qui apprend.</span>}
              </button>
              <input ref={champNouvelle} type="file" accept="image/*" multiple hidden
                onChange={ev => { const f = [...(ev.target.files ?? [])]; ev.target.value = ''; if (f.length) void nouvelles(f) }} />
              <LigneEnvoi etat={etatNouvelle} />
            </div>
          )}
        </section>

        {deux && (
          <section className="grid gap-2 rounded-2xl p-4" aria-label="Comparaison"
            style={{ background: `${ACCENT}14`, border: `1px solid ${ACCENT}55` }}>
            <h2 className="text-[15px] font-semibold" style={{ color: 'var(--node-title)' }}>
              {nomUnite(0)} et {nomUnite(1)}, les mêmes journées
            </h2>
            <ChampEnregistre valeur={serie.comparaison.texte} multiligne rows={3} label="Ce que la comparaison t'apprend"
              placeholder={`Ce que la ${nomUnite(1)} montre que la ${nomUnite(0)} ne montre pas, ou l'inverse.`}
              className="text-[14px]" style={{ background: 'var(--node-bg)' }}
              enregistrer={v => ecrire(source.texte(serie.id, 'comparaison', v))} />
          </section>
        )}

        <footer className="flex flex-wrap gap-x-5 gap-y-2 border-t pt-3" style={{ borderColor: 'var(--node-border)' }}>
          <Link href={`${retour}#galerie`}
            className={`inline-flex items-center gap-1.5 text-[13px] hover:underline ${FOCUS}`} style={{ color: 'var(--trade-bleu)' }}>
            <Images size={13} /> La galerie du concept
          </Link>
          <Link href={`/notes/${encodeURIComponent(serie.id)}`}
            className={`inline-flex items-center gap-1.5 text-[13px] hover:underline ${FOCUS}`} style={{ color: 'var(--trade-bleu)' }}>
            <ExternalLink size={13} /> La note de la série
          </Link>
        </footer>
      </article>
    </div>
  )
}

function CarteJour({ serie, jour, u, c, unite, avecUnite, source, appliquer }: {
  serie: Serie
  jour: number
  u: 0 | 1
  c: CaseJour
  unite: string
  avecUnite: boolean
  source: SourceSerie
  appliquer: (s: Serie) => void
}) {
  const [etat, setEtat] = useState<EtatEnvoi>('')
  const champFichier = useRef<HTMLInputElement>(null)
  const plein = c.captures.length >= CAPTURES_MAX_JOUR

  const envoyer = useCallback(async (fichiers: Blob[]) => {
    const libres = CAPTURES_MAX_JOUR - c.captures.length
    if (libres <= 0) { setEtat('plein'); return }
    setEtat('envoi')
    try {
      let dernier: Serie | null = null
      for (const f of fichiers.slice(0, libres)) {
        const r = await source.capture(serie.id, jour, u, f)
        if (r === 'plein') { setEtat('plein'); break }
        dernier = r
      }
      if (dernier) { appliquer(dernier); setEtat('') }
    } catch {
      setEtat('erreur')
    }
  }, [appliquer, c.captures.length, jour, serie.id, source, u])

  // Coller dans une journée l'ajoute à CETTE journée (et pas à une neuve).
  const coller = (ev: ClipboardEvent<HTMLElement>) => {
    const images = imagesCollees(ev)
    if (!images.length) return
    ev.preventDefault()
    ev.stopPropagation()
    void envoyer(images)
  }

  const retirer = async (bloc: string) => {
    try { appliquer(await source.retirer(serie.id, bloc)); setEtat('') } catch { setEtat('erreur') }
  }

  const ecrireChamp = async (champ: ChampJour, v: string) => appliquer(await source.champ(serie.id, jour, u, champ, v))
  const nom = `Journée ${jour}${avecUnite ? `, ${unite}` : ''}`

  return (
    <div className="grid gap-2 rounded-2xl p-3" style={SURFACE} onPaste={coller} aria-label={nom}>
      <div className="flex items-center gap-2">
        <span className="grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[12px] font-semibold"
          style={c.captures.length ? { background: ACCENT, color: 'white' } : { background: 'var(--case-bg)', color: 'var(--node-meta)' }}>
          {jour}
        </span>
        {avecUnite && (
          <span className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold" style={{ background: 'var(--case-bg)', color: 'var(--node-meta)' }}>{unite}</span>
        )}
        <span className="flex-1" />
        <OuvrirLien url={c.lien} label={`Ouvrir la journée ${jour} dans TradingView`} />
      </div>

      {c.captures.map((x, i) => (
        <figure key={x.id} className="relative">
          <a href={x.url} target="_blank" rel="noreferrer" className={`block ${FOCUS}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={x.url} alt={`${nom}, capture ${i + 1}`} loading="lazy"
              className="w-full rounded-lg object-cover" style={{ border: '1px solid var(--node-border)' }} />
          </a>
          <AnnoterCapture src={x.url} />
          <button type="button" onClick={() => retirer(x.id)} aria-label={`Retirer la capture ${i + 1} de la journée ${jour}`}
            className={`absolute right-1.5 top-1.5 grid size-6 cursor-pointer place-items-center rounded-full ${FOCUS}`}
            style={{ ...SURFACE, color: 'var(--node-meta)' }}>
            <X size={13} />
          </button>
        </figure>
      ))}

      {!plein && (
        <button type="button" onClick={() => champFichier.current?.click()}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-[12px] ${c.captures.length ? 'py-1.5' : 'py-8'} ${FOCUS}`}
          style={{ border: '1.5px dashed var(--node-border)', color: 'var(--node-meta)' }}>
          <ImagePlus size={14} />
          {c.captures.length ? 'Autre capture' : `Capture en ${unite} : colle-la ici (Ctrl+V)`}
        </button>
      )}
      <input ref={champFichier} type="file" accept="image/*" multiple hidden
        onChange={ev => { const f = [...(ev.target.files ?? [])]; ev.target.value = ''; if (f.length) void envoyer(f) }} />
      <LigneEnvoi etat={etat} />

      {/* Le verdict sur une ligne logique (Entrée valide), qui passe à la ligne s'il est long. */}
      <ChampEnregistre valeur={c.verdict} multiligne titre rows={1} label={`Verdict de la journée ${jour}`} placeholder="Verdict : No trade, Pas d'opportunité…"
        className="text-[13.5px] font-medium" enregistrer={v => ecrireChamp('verdict', v)} />
      {!c.verdict && c.captures.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Verdicts fréquents">
          {VERDICTS_PROPOSES.slice(0, 3).map(v => (
            <button key={v} type="button" onClick={() => { void ecrireChamp('verdict', v).catch(() => setEtat('erreur')) }}
              className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11.5px] hover:underline ${FOCUS}`}
              style={{ background: 'var(--case-bg)', color: 'var(--node-meta)' }}>
              {v}
            </button>
          ))}
        </div>
      )}
      <ChampEnregistre valeur={c.lien} lien label={`Lien TradingView de la journée ${jour}, facultatif`} placeholder="Lien TradingView, facultatif"
        className="text-[12px]" enregistrer={v => ecrireChamp('lien', v)} />
    </div>
  )
}
