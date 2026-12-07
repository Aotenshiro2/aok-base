'use client'

// L'étude de prix (06/12/2026, lot 3 du journal du jour) : les 7 blocs du
// modèle de Brice, du plus haut au plus bas, prêts à remplir. Par bloc : les
// captures (1 à 3, bouton ou Ctrl+V), puis la phrase de lecture SOUS les
// images, enregistrée quand on quitte le champ. Un bloc vide peut rester vide.
// Logique pure : src/lib/etude-prix-pur.ts.

import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from 'react'
import Link from 'next/link'
import { ExternalLink, ImagePlus, X } from 'lucide-react'
import {
  CAPTURES_MAX, PHRASE_MAX, nomCapture, resumeEtude, type Etude, type EtapeRemplie, type EtudeResume,
} from '@/lib/etude-prix-pur'
import { FOCUS, SURFACE } from '@/components/mes-trades/commun'
import AnnoterCapture from '@/components/annotation/AnnoterCapture'

/** Les gestes de l'étude ; l'aperçu sur données fictives en passe une autre. */
export interface SourceEtude {
  lancer: (jour: string, marche: string | null) => Promise<Etude>
  lire: (id: string) => Promise<Etude>
  phrase: (id: string, etape: string, texte: string) => Promise<Etude>
  capture: (id: string, etape: string, fichier: Blob) => Promise<Etude | 'plein'>
  retirer: (id: string, bloc: string) => Promise<Etude>
}

async function lireReponse(r: Response): Promise<Etude> {
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return (await r.json()).etude as Etude
}

function enDataUrl(f: Blob): Promise<string> {
  return new Promise((ok, ko) => {
    const lecteur = new FileReader()
    lecteur.onload = () => ok(String(lecteur.result))
    lecteur.onerror = () => ko(new Error('Lecture de l\'image impossible'))
    lecteur.readAsDataURL(f)
  })
}

/** L'image prête à l'envoi : telle quelle si elle est légère, sinon en JPEG de 2560 px au plus. */
export async function preparerImage(f: Blob): Promise<{ dataUrl: string; mime: string }> {
  const brut = await enDataUrl(f)
  if (brut.length <= 3_000_000) return { dataUrl: brut, mime: f.type || 'image/png' }
  const img = await createImageBitmap(f)
  const echelle = Math.min(1, 2560 / img.width)
  const toile = document.createElement('canvas')
  toile.width = Math.round(img.width * echelle)
  toile.height = Math.round(img.height * echelle)
  toile.getContext('2d')!.drawImage(img, 0, 0, toile.width, toile.height)
  return { dataUrl: toile.toDataURL('image/jpeg', 0.85), mime: 'image/jpeg' }
}

export const SOURCE_ETUDE_API: SourceEtude = {
  async lancer(jour, marche) {
    return lireReponse(await fetch('/api/journal/etude', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jour, marche }),
    }))
  },
  async lire(id) {
    return lireReponse(await fetch(`/api/journal/etude?id=${encodeURIComponent(id)}`))
  },
  async phrase(id, etape, texte) {
    return lireReponse(await fetch('/api/journal/etude', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, etape, phrase: texte }),
    }))
  },
  async capture(id, etape, fichier) {
    const { dataUrl, mime } = await preparerImage(fichier)
    // Le même envoi que les images des notes (stockage « extension-images » du membre).
    const envoi = await fetch(`/api/notes/${encodeURIComponent(id)}/messages/upload`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl: dataUrl, path: nomCapture(etape, Date.now(), mime) }),
    })
    if (!envoi.ok) throw new Error(envoi.status === 413 ? 'Image trop lourde.' : `HTTP ${envoi.status}`)
    const { url } = await envoi.json()
    const r = await fetch('/api/journal/etude', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, etape, capture: url }),
    })
    if (r.status === 409) return 'plein'
    return lireReponse(r)
  },
  async retirer(id, bloc) {
    return lireReponse(await fetch(`/api/journal/etude?id=${encodeURIComponent(id)}&bloc=${encodeURIComponent(bloc)}`, { method: 'DELETE' }))
  },
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const NOMS_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
function titreJour(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number)
  return `${NOMS_JOURS[new Date(Date.UTC(a, m - 1, j)).getUTCDay()]} ${j} ${MOIS[m - 1]} ${a}`
}

export default function PanneauEtude({ id, source, fermer, majResume }: {
  id: string
  source: SourceEtude
  fermer: () => void
  /** Prévient le calendrier quand l'étude change (blocs remplis). */
  majResume: (r: EtudeResume) => void
}) {
  const [etude, setEtude] = useState<Etude | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    let vivant = true
    setEtude(null)
    setErreur(null)
    source.lire(id).then(e => { if (vivant) setEtude(e) }, () => { if (vivant) setErreur('L\'étude n\'a pas pu être lue.') })
    return () => { vivant = false }
  }, [id, source])

  const appliquer = useCallback((e: Etude) => {
    setEtude(e)
    majResume(resumeEtude(e))
  }, [majResume])

  return (
    <article className="grid gap-4 rounded-2xl p-4" style={SURFACE} aria-label="Étude de prix">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[12px] first-letter:uppercase" style={{ color: 'var(--node-meta)' }}>
            {etude ? titreJour(etude.jour) : 'Étude de prix'}
          </p>
          <h2 className="text-[20px] font-semibold" style={{ color: 'var(--node-title)' }}>
            Étude de prix{etude?.marche ? ` · ${etude.marche}` : ''}
          </h2>
          {etude && (
            <p className="text-[12px]" style={{ color: 'var(--node-meta)' }}>
              Du plus haut au plus bas. {etude.remplies} bloc{etude.remplies > 1 ? 's' : ''} rempli{etude.remplies > 1 ? 's' : ''} sur {etude.etapes.length}, un bloc peut rester vide.
            </p>
          )}
        </div>
        <button type="button" onClick={fermer} aria-label="Fermer l'étude"
          className={`grid size-7 cursor-pointer place-items-center rounded-full hover:bg-[var(--case-bg)] ${FOCUS}`} style={{ color: 'var(--node-meta)' }}>
          <X size={15} />
        </button>
      </header>

      {erreur && <p className="text-[12.5px]" style={{ color: 'var(--trade-rouge)' }}>{erreur}</p>}
      {!etude && !erreur && <p className="text-[13px]" style={{ color: 'var(--node-meta)' }}>Ouverture de l&apos;étude…</p>}

      {etude && (
        <ol className="grid gap-5">
          {etude.etapes.map(e => (
            <BlocEtude key={e.cle} etude={etude} etape={e} source={source} appliquer={appliquer} />
          ))}
        </ol>
      )}

      {etude && (
        <footer className="border-t pt-3" style={{ borderColor: 'var(--node-border)' }}>
          <Link href={`/notes/${encodeURIComponent(etude.id)}`}
            className={`inline-flex items-center gap-1.5 text-[13px] hover:underline ${FOCUS}`} style={{ color: 'var(--trade-bleu)' }}>
            <ExternalLink size={13} /> La note de l&apos;étude
          </Link>
        </footer>
      )}
    </article>
  )
}

function BlocEtude({ etude, etape, source, appliquer }: {
  etude: Etude
  etape: EtapeRemplie
  source: SourceEtude
  appliquer: (e: Etude) => void
}) {
  const [texte, setTexte] = useState(etape.phrase)
  const [etat, setEtat] = useState<'' | 'envoi' | 'enregistre' | 'erreur' | 'plein'>('')
  const champFichier = useRef<HTMLInputElement>(null)
  const plein = etape.captures.length >= CAPTURES_MAX

  // L'étude relue (autre bloc enregistré) ne doit pas écraser ce qu'on tape.
  const dernierePhrase = useRef(etape.phrase)
  useEffect(() => {
    if (etape.phrase !== dernierePhrase.current) { dernierePhrase.current = etape.phrase; setTexte(etape.phrase) }
  }, [etape.phrase])

  const envoyer = useCallback(async (fichiers: Blob[]) => {
    const libres = CAPTURES_MAX - etape.captures.length
    if (libres <= 0) { setEtat('plein'); return }
    setEtat('envoi')
    try {
      let derniere: Etude | null = null
      for (const f of fichiers.slice(0, libres)) {
        const r = await source.capture(etude.id, etape.cle, f)
        if (r === 'plein') { setEtat('plein'); break }
        derniere = r
      }
      if (derniere) { appliquer(derniere); setEtat('') }
    } catch {
      setEtat('erreur')
    }
  }, [appliquer, etape.captures.length, etape.cle, etude.id, source])

  const coller = (ev: ClipboardEvent<HTMLElement>) => {
    const images = [...ev.clipboardData.files].filter(f => f.type.startsWith('image/'))
    if (images.length === 0) return
    ev.preventDefault()
    void envoyer(images)
  }

  const enregistrer = async () => {
    if (texte.trim() === etape.phrase.trim()) return
    setEtat('envoi')
    try {
      const e = await source.phrase(etude.id, etape.cle, texte)
      dernierePhrase.current = e.etapes.find(x => x.cle === etape.cle)?.phrase ?? ''
      appliquer(e)
      setEtat('enregistre')
    } catch {
      setEtat('erreur')
    }
  }

  const retirer = async (bloc: string) => {
    try { appliquer(await source.retirer(etude.id, bloc)); setEtat('') } catch { setEtat('erreur') }
  }

  const rempli = !!etape.phrase || etape.captures.length > 0
  return (
    <li className="grid gap-2" onPaste={coller} aria-label={`${etape.numero}. ${etape.titre}`}>
      <div className="flex items-baseline gap-2">
        <span className="grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold"
          style={rempli ? { background: 'var(--trade-bleu)', color: 'white' } : { background: 'var(--case-bg)', color: 'var(--node-meta)' }}>
          {etape.numero}
        </span>
        <h3 className="text-[15px] font-semibold" style={{ color: 'var(--node-title)' }}>{etape.titre}</h3>
        <span className="text-[12px]" style={{ color: 'var(--node-meta)' }}>{etape.detail}</span>
      </div>

      {etape.captures.length > 0 && (
        <div className={`grid gap-2 ${etape.captures.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {etape.captures.map((c, i) => (
            <figure key={c.id} className="relative">
              <a href={c.url} target="_blank" rel="noreferrer" className={`block ${FOCUS}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.url} alt={`${etape.titre}, capture ${i + 1}`} loading="lazy"
                  className="w-full rounded-lg object-cover" style={{ border: '1px solid var(--node-border)' }} />
              </a>
              <AnnoterCapture src={c.url} />
              <button type="button" onClick={() => retirer(c.id)} aria-label={`Retirer la capture ${i + 1} de ${etape.titre}`}
                className={`absolute right-1.5 top-1.5 grid size-6 cursor-pointer place-items-center rounded-full ${FOCUS}`}
                style={{ ...SURFACE, color: 'var(--node-meta)' }}>
                <X size={13} />
              </button>
            </figure>
          ))}
        </div>
      )}

      {!plein && (
        <button type="button" onClick={() => champFichier.current?.click()}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-[12.5px] ${etape.captures.length ? 'py-2' : 'py-5'} ${FOCUS}`}
          style={{ border: '1.5px dashed var(--node-border)', color: 'var(--node-meta)' }}>
          <ImagePlus size={15} />
          {etape.captures.length ? 'Ajouter une capture' : 'Ajouter une capture, ou colle-la ici (Ctrl+V)'}
        </button>
      )}
      <input ref={champFichier} type="file" accept="image/*" multiple hidden
        onChange={ev => { const f = [...(ev.target.files ?? [])]; ev.target.value = ''; if (f.length) void envoyer(f) }} />

      <textarea value={texte} onChange={ev => setTexte(ev.target.value)} onBlur={enregistrer}
        maxLength={PHRASE_MAX} rows={2} placeholder={etape.exemple} aria-label={`Ta lecture : ${etape.titre}`}
        className={`w-full resize-y rounded-lg px-3 py-2 text-[13.5px] leading-relaxed ${FOCUS}`}
        style={{ background: 'var(--case-bg)', color: 'var(--node-title)', border: '1px solid transparent' }} />

      {etat && (
        <p className="text-[11.5px]" style={{ color: etat === 'erreur' ? 'var(--trade-rouge)' : 'var(--node-meta)' }} aria-live="polite">
          {etat === 'envoi' && 'Enregistrement…'}
          {etat === 'enregistre' && 'Enregistré.'}
          {etat === 'plein' && `${CAPTURES_MAX} captures au plus par bloc.`}
          {etat === 'erreur' && 'Pas enregistré : réessaie.'}
        </p>
      )}
    </li>
  )
}
