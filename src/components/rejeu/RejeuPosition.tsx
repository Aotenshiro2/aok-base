'use client'

// Le rejeu d'une position (07/12/2026, lot 5) : la façon de Brice d'analyser
// une position dans Notion, en table d'étude. En haut, très peu de texte : son
// état d'esprit (quelques mots d'un clic, une phrase) et la qualité du setup
// (A, B ou C d'un clic, une phrase rapide). Puis les captures de la MÊME
// position dans l'ordre du temps, une bougie de plus à chaque image, avec une
// courte phrase facultative sous chacune (contexte, niveau, attente, plan de
// sortie : breakeven, TP). Coller une capture (Ctrl+V) n'importe où sur la page
// = l'étape suivante. « Rejouer » montre les étapes une à une (flèches du
// clavier). Logique pure : src/lib/rejeu-pur.ts.

import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, ImagePlus, Images, List, Play, X } from 'lucide-react'
import {
  MOTS_ETAT, QUALITES, jourLisible, nomCaptureRejeu, prochaineEtape, type EtapeRejeu, type Rejeu,
} from '@/lib/rejeu-pur'
import { preparerImage } from '@/components/journal-du-jour/EtudePrix'
import { ChampEnregistre } from '@/components/cours/Devoir'
import { FOCUS, SURFACE } from '@/components/mes-trades/commun'
import AnnoterCapture from '@/components/annotation/AnnoterCapture'

const ACCENT = '#8B5CF6'

/** Les gestes du rejeu ; l'aperçu sur données fictives en passe une autre. */
export interface SourceRejeu {
  titre: (id: string, titre: string) => Promise<Rejeu>
  bloc: (id: string, bloc: 'etat' | 'mots' | 'qualite' | 'setup', valeur: string | string[]) => Promise<Rejeu>
  phrase: (id: string, etape: number, phrase: string) => Promise<Rejeu>
  /** etape null : une étape neuve après la dernière. */
  capture: (id: string, etape: number | null, fichier: Blob) => Promise<Rejeu | 'plein'>
  depuisCarnet: (id: string) => Promise<Rejeu>
  retirer: (id: string, bloc: string) => Promise<Rejeu>
}

const URL_API = '/api/journal/rejeu'

async function lireReponse(r: Response): Promise<Rejeu> {
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(typeof j?.error === 'string' ? j.error : `HTTP ${r.status}`)
  return j.rejeu as Rejeu
}

const patch = (corps: Record<string, unknown>) => fetch(URL_API, {
  method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
})

export const SOURCE_REJEU_API: SourceRejeu = {
  async titre(id, titre) { return lireReponse(await patch({ id, titre })) },
  async bloc(id, bloc, valeur) { return lireReponse(await patch({ id, bloc, valeur })) },
  async phrase(id, etape, phrase) { return lireReponse(await patch({ id, etape, phrase })) },
  async capture(id, etape, fichier) {
    const { dataUrl, mime } = await preparerImage(fichier)
    // Le même envoi que les images des notes (stockage « extension-images » du membre).
    const envoi = await fetch(`/api/notes/${encodeURIComponent(id)}/messages/upload`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl: dataUrl, path: nomCaptureRejeu(etape ?? 0, Date.now(), mime) }),
    })
    if (!envoi.ok) throw new Error(envoi.status === 413 ? 'Image trop lourde.' : `HTTP ${envoi.status}`)
    const { url } = await envoi.json()
    const r = await patch({ id, etape, capture: url })
    if (r.status === 409) return 'plein'
    return lireReponse(r)
  },
  async depuisCarnet(id) { return lireReponse(await patch({ id, depuisCarnet: true })) },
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
      {etat === 'plein' && 'Le rejeu est plein.'}
    </p>
  )
}

/** Les images d'un collage (Ctrl+V), vide s'il n'y en a pas. */
const imagesCollees = (ev: ClipboardEvent<HTMLElement>) => [...ev.clipboardData.files].filter(f => f.type.startsWith('image/'))

const puce = (actif: boolean) => (actif
  ? { background: ACCENT, color: 'white', border: `1px solid ${ACCENT}` }
  : { background: 'var(--case-bg)', color: 'var(--node-meta)', border: '1px solid transparent' })

export type VueRejeu = 'liste' | 'rejouer'

export default function RejeuPosition({ initial, source = SOURCE_REJEU_API, retour, capturesCarnet = 0, vueInitiale = 'liste' }: {
  initial: Rejeu
  source?: SourceRejeu
  /** La fiche du trade dans « Mes trades ». */
  retour: string
  /** Les captures du trade dans le Carnet, proposées d'un clic quand le rejeu est vide. */
  capturesCarnet?: number
  vueInitiale?: VueRejeu
}) {
  const [rejeu, setRejeu] = useState(initial)
  const [vue, setVue] = useState<VueRejeu>(vueInitiale)
  const [etatNouvelle, setEtatNouvelle] = useState<EtatEnvoi>('')
  const [etatEntete, setEtatEntete] = useState<'' | 'erreur'>('')
  const champNouvelle = useRef<HTMLInputElement>(null)
  useEffect(() => { setRejeu(initial) }, [initial])

  const suivante = prochaineEtape(rejeu)
  const ecrire = useCallback(async (geste: Promise<Rejeu>) => { setRejeu(await geste) }, [])
  const clic = (geste: () => Promise<Rejeu>) => {
    setEtatEntete('')
    geste().then(setRejeu, () => setEtatEntete('erreur'))
  }

  /** Une étape neuve par image collée ou choisie, dans l'ordre. */
  const nouvelles = useCallback(async (fichiers: Blob[]) => {
    if (!fichiers.length) return
    setEtatNouvelle('envoi')
    try {
      let dernier: Rejeu | null = null
      for (const f of fichiers) {
        const r = await source.capture(rejeu.id, null, f)
        if (r === 'plein') { setEtatNouvelle('plein'); break }
        dernier = r
        setRejeu(r)
      }
      if (dernier) setEtatNouvelle('')
    } catch {
      setEtatNouvelle('erreur')
    }
  }, [rejeu.id, source])

  // Coller une image n'importe où sur la page (hors d'une étape sans capture) = l'étape suivante.
  const coller = (ev: ClipboardEvent<HTMLElement>) => {
    const images = imagesCollees(ev)
    if (!images.length) return
    ev.preventDefault()
    void nouvelles(images)
  }

  const basculerMot = (mot: string) => {
    const mots = rejeu.mots.includes(mot) ? rejeu.mots.filter(m => m !== mot) : [...rejeu.mots, mot]
    clic(() => source.bloc(rejeu.id, 'mots', mots))
  }
  const noter = (q: string) => clic(() => source.bloc(rejeu.id, 'qualite', rejeu.qualite === q ? '' : q))

  const sousTitre = [rejeu.instrument, rejeu.ordre ? `Trade ${rejeu.ordre}` : null, rejeu.jour ? jourLisible(rejeu.jour) : null].filter(Boolean).join(' · ')
  const avecCaptures = rejeu.etapes.filter(e => e.capture)

  return (
    <div className="flex-1 overflow-y-auto" onPaste={coller}>
      <article className="mx-auto grid max-w-4xl gap-6 px-4 py-6" aria-label="Rejeu de la position">
        <header className="grid gap-3">
          <Link href={retour} className={`inline-flex w-fit items-center gap-1.5 text-[12.5px] hover:underline ${FOCUS}`} style={{ color: 'var(--node-meta)' }}>
            <ArrowLeft size={13} /> Le trade
          </Link>
          <p className="text-[11.5px] font-semibold uppercase tracking-wide" style={{ color: ACCENT }}>
            Rejeu de la position{sousTitre ? <span style={{ color: 'var(--node-meta)' }}> · {sousTitre}</span> : null}
          </p>
          <ChampEnregistre valeur={rejeu.titre} vide={false} multiligne titre rows={1} label="Titre du rejeu" placeholder="Titre du rejeu"
            className="text-[22px] font-semibold leading-tight" style={{ background: 'transparent', padding: '2px 0' }}
            enregistrer={v => ecrire(source.titre(rejeu.id, v))} />

          <div className="grid gap-3 sm:grid-cols-2">
            <section className="grid content-start gap-2 rounded-2xl p-3" style={SURFACE} aria-label="État d'esprit">
              <h2 className="text-[13px] font-semibold" style={{ color: 'var(--node-title)' }}>État d&apos;esprit</h2>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mots d'un clic">
                {MOTS_ETAT.map(m => {
                  const actif = rejeu.mots.includes(m)
                  return (
                    <button key={m} type="button" aria-pressed={actif} onClick={() => basculerMot(m)}
                      className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[12px] ${FOCUS}`} style={puce(actif)}>
                      {m}
                    </button>
                  )
                })}
              </div>
              <ChampEnregistre valeur={rejeu.etat.texte} multiligne rows={2} label="Ton état d'esprit, en quelques mots"
                placeholder="Comment tu étais avant et pendant le trade."
                className="text-[13px]" enregistrer={v => ecrire(source.bloc(rejeu.id, 'etat', v))} />
            </section>

            <section className="grid content-start gap-2 rounded-2xl p-3" style={SURFACE} aria-label="Qualité du setup">
              <h2 className="text-[13px] font-semibold" style={{ color: 'var(--node-title)' }}>Qualité du setup</h2>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Note du setup">
                {QUALITES.map(q => {
                  const actif = rejeu.qualite.startsWith(q)
                  return (
                    <button key={q} type="button" aria-pressed={actif} onClick={() => noter(q)}
                      className={`grid h-8 min-w-10 cursor-pointer place-items-center rounded-lg px-2 font-mono text-[14px] font-semibold ${FOCUS}`} style={puce(actif)}>
                      {actif ? rejeu.qualite : q}
                    </button>
                  )
                })}
                <span className="text-[11.5px]" style={{ color: 'var(--node-meta)' }}>A, B ou C, comme tes jugements.</span>
              </div>
              <ChampEnregistre valeur={rejeu.setup.texte} multiligne titre rows={1} label="La qualité du setup, rapidement"
                placeholder="Rapidement : ce qui le rend propre ou pas."
                className="text-[13px]" enregistrer={v => ecrire(source.bloc(rejeu.id, 'setup', v))} />
            </section>
          </div>
          {etatEntete === 'erreur' && <p className="text-[11.5px]" style={{ color: 'var(--trade-rouge)' }}>Pas enregistré : réessaie.</p>}
        </header>

        <section className="grid gap-3" aria-label="Les captures">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold" style={{ color: 'var(--node-title)' }}>
              {rejeu.etapes.length === 0 ? 'Les captures' : `${rejeu.etapes.length} étape${rejeu.etapes.length > 1 ? 's' : ''}`}
            </h2>
            {avecCaptures.length > 1 && (
              <div role="tablist" aria-label="Affichage" className="inline-flex rounded-lg p-0.5 text-[12.5px]" style={{ background: 'var(--case-bg)' }}>
                {(['liste', 'rejouer'] as VueRejeu[]).map(v => {
                  const actif = vue === v
                  return (
                    <button key={v} type="button" role="tab" aria-selected={actif} onClick={() => setVue(v)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 ${FOCUS}`}
                      style={actif ? { ...SURFACE, color: 'var(--node-title)', fontWeight: 600 } : { color: 'var(--node-meta)' }}>
                      {v === 'liste' ? <><List size={13} /> Toutes</> : <><Play size={13} /> Rejouer</>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {rejeu.etapes.length === 0 && capturesCarnet > 0 && (
            <button type="button" onClick={() => clic(() => source.depuisCarnet(rejeu.id))}
              className={`inline-flex w-fit cursor-pointer items-center gap-2 rounded-full px-3.5 py-[7px] text-[12.5px] font-semibold ${FOCUS}`}
              style={{ background: 'var(--case-bg)', color: 'var(--node-title)' }}>
              <Images size={14} /> Partir {capturesCarnet > 1 ? `des ${capturesCarnet} captures` : 'de la capture'} du Carnet
            </button>
          )}

          {vue === 'rejouer' && avecCaptures.length > 1 ? (
            <Lecteur etapes={avecCaptures} />
          ) : rejeu.etapes.length > 0 && (
            <ol className="grid gap-4">
              {rejeu.etapes.map(e => (
                <li key={e.numero}>
                  <CarteEtape rejeu={rejeu} e={e} source={source} appliquer={setRejeu} />
                </li>
              ))}
            </ol>
          )}

          {suivante !== null && vue === 'liste' && (
            <div className="grid gap-1">
              <button type="button" onClick={() => champNouvelle.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-4 ${rejeu.etapes.length ? 'py-5' : 'py-10'} text-center text-[13px] ${FOCUS}`}
                style={{ border: '1.5px dashed var(--node-border)', color: 'var(--node-meta)' }}>
                <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--node-title)' }}>
                  <ImagePlus size={16} /> {rejeu.etapes.length ? `Étape ${suivante}` : 'Première capture'}
                </span>
                <span>Colle la capture (Ctrl+V) n&apos;importe où sur la page, ou clique pour la choisir.</span>
                {rejeu.etapes.length === 0 && <span>Mêmes zones, mêmes niveaux, une bougie de plus à chaque image.</span>}
              </button>
              <input ref={champNouvelle} type="file" accept="image/*" multiple hidden
                onChange={ev => { const f = [...(ev.target.files ?? [])]; ev.target.value = ''; if (f.length) void nouvelles(f) }} />
              <LigneEnvoi etat={etatNouvelle} />
            </div>
          )}
        </section>

        <footer className="flex flex-wrap gap-x-5 gap-y-2 border-t pt-3" style={{ borderColor: 'var(--node-border)' }}>
          <Link href={retour} className={`inline-flex items-center gap-1.5 text-[13px] hover:underline ${FOCUS}`} style={{ color: 'var(--trade-bleu)' }}>
            <ArrowLeft size={13} /> La fiche du trade
          </Link>
          <Link href={`/notes/${encodeURIComponent(rejeu.id)}`}
            className={`inline-flex items-center gap-1.5 text-[13px] hover:underline ${FOCUS}`} style={{ color: 'var(--trade-bleu)' }}>
            <ExternalLink size={13} /> La note du rejeu
          </Link>
        </footer>
      </article>
    </div>
  )
}

/** Les étapes une à une, comme on rejoue le graphique : flèches du clavier ou boutons. */
function Lecteur({ etapes }: { etapes: EtapeRejeu[] }) {
  const [i, setI] = useState(0)
  const zone = useRef<HTMLDivElement>(null)
  const max = etapes.length - 1
  const k = Math.min(i, max)
  const e = etapes[k]
  const aller = useCallback((d: number) => setI(x => Math.max(0, Math.min(max, Math.min(x, max) + d))), [max])

  useEffect(() => {
    const touche = (ev: KeyboardEvent) => {
      const cible = ev.target as HTMLElement | null
      if (cible && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' || cible.isContentEditable)) return
      if (ev.key === 'ArrowRight') { ev.preventDefault(); aller(1) }
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); aller(-1) }
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [aller])

  const bouton = `grid size-9 shrink-0 cursor-pointer place-items-center rounded-full disabled:cursor-default disabled:opacity-40 ${FOCUS}`
  return (
    <div ref={zone} className="grid gap-2 rounded-2xl p-3" style={SURFACE} aria-roledescription="lecteur" aria-label="Rejouer la position">
      <div className="flex items-center gap-2">
        <button type="button" className={bouton} style={{ background: 'var(--case-bg)', color: 'var(--node-title)' }}
          onClick={() => aller(-1)} disabled={k === 0} aria-label="Étape précédente">
          <ChevronLeft size={16} />
        </button>
        <div className="grid flex-1 gap-1">
          <p className="text-center text-[12.5px] font-semibold" style={{ color: 'var(--node-title)' }} aria-live="polite">
            Étape {e.numero} <span style={{ color: 'var(--node-meta)', fontWeight: 400 }}>· {k + 1} / {etapes.length}</span>
          </p>
          <div className="flex gap-0.5" aria-hidden="true">
            {etapes.map((x, j) => (
              <span key={x.numero} className="h-1 flex-1 rounded-full" style={{ background: j <= k ? ACCENT : 'var(--case-bg)' }} />
            ))}
          </div>
        </div>
        <button type="button" className={bouton} style={{ background: 'var(--case-bg)', color: 'var(--node-title)' }}
          onClick={() => aller(1)} disabled={k === max} aria-label="Étape suivante">
          <ChevronRight size={16} />
        </button>
      </div>
      {e.capture && (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={e.capture.url} alt={`Étape ${e.numero}`} className="w-full rounded-lg" style={{ border: '1px solid var(--node-border)' }} />
          <AnnoterCapture src={e.capture.url} />
        </div>
      )}
      <p className="min-h-5 text-[13.5px]" style={{ color: e.phrase ? 'var(--node-title)' : 'var(--node-meta)' }}>
        {e.phrase || 'Pas de phrase pour cette étape.'}
      </p>
      <p className="text-[11px]" style={{ color: 'var(--node-meta)' }}>Flèches gauche et droite du clavier pour avancer bougie par bougie.</p>
    </div>
  )
}

function CarteEtape({ rejeu, e, source, appliquer }: {
  rejeu: Rejeu
  e: EtapeRejeu
  source: SourceRejeu
  appliquer: (r: Rejeu) => void
}) {
  const [etat, setEtat] = useState<EtatEnvoi>('')
  const champFichier = useRef<HTMLInputElement>(null)

  const envoyer = useCallback(async (fichier: Blob) => {
    setEtat('envoi')
    try {
      const r = await source.capture(rejeu.id, e.numero, fichier)
      if (r === 'plein') { setEtat('plein'); return }
      appliquer(r)
      setEtat('')
    } catch {
      setEtat('erreur')
    }
  }, [appliquer, e.numero, rejeu.id, source])

  // Coller dans une étape sans capture la remplit (et ne crée pas d'étape neuve).
  const coller = (ev: ClipboardEvent<HTMLElement>) => {
    if (e.capture) return
    const images = imagesCollees(ev)
    if (!images.length) return
    ev.preventDefault()
    ev.stopPropagation()
    void envoyer(images[0])
  }

  const retirer = async (bloc: string) => {
    try { appliquer(await source.retirer(rejeu.id, bloc)); setEtat('') } catch { setEtat('erreur') }
  }

  return (
    <div className="grid gap-2 rounded-2xl p-3" style={SURFACE} onPaste={coller} aria-label={`Étape ${e.numero}`}>
      <div className="flex items-center gap-2">
        <span className="grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[12px] font-semibold"
          style={e.capture ? { background: ACCENT, color: 'white' } : { background: 'var(--case-bg)', color: 'var(--node-meta)' }}>
          {e.numero}
        </span>
      </div>
      {e.capture ? (
        <figure className="relative">
          <a href={e.capture.url} target="_blank" rel="noreferrer" className={`block ${FOCUS}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.capture.url} alt={`Étape ${e.numero}`} loading="lazy"
              className="w-full rounded-lg object-cover" style={{ border: '1px solid var(--node-border)' }} />
          </a>
          <AnnoterCapture src={e.capture.url} />
          <button type="button" onClick={() => retirer(e.capture!.id)} aria-label={`Retirer la capture de l'étape ${e.numero}`}
            className={`absolute right-1.5 top-1.5 grid size-6 cursor-pointer place-items-center rounded-full ${FOCUS}`}
            style={{ ...SURFACE, color: 'var(--node-meta)' }}>
            <X size={13} />
          </button>
        </figure>
      ) : (
        <>
          <button type="button" onClick={() => champFichier.current?.click()}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-8 text-[12px] ${FOCUS}`}
            style={{ border: '1.5px dashed var(--node-border)', color: 'var(--node-meta)' }}>
            <ImagePlus size={14} /> Capture : colle-la ici (Ctrl+V)
          </button>
          <input ref={champFichier} type="file" accept="image/*" hidden
            onChange={ev => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) void envoyer(f) }} />
        </>
      )}
      <LigneEnvoi etat={etat} />
      <ChampEnregistre valeur={e.phrase} multiligne titre rows={1} label={`Phrase de l'étape ${e.numero}, facultative`}
        placeholder="Facultatif : contexte, niveau, attente, breakeven, TP…"
        className="text-[13px]" enregistrer={v => appliquer2(source.phrase(rejeu.id, e.numero, v), appliquer)} />
    </div>
  )
}

const appliquer2 = async (geste: Promise<Rejeu>, appliquer: (r: Rejeu) => void) => { appliquer(await geste) }
