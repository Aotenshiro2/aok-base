'use client'

// Le devoir (07/12/2026, lot 4) : la table d'étude d'un devoir de trading,
// comme Brice le faisait dans Notion. En haut le titre anglais et sa
// traduction, la consigne et la vidéo (facultatives), les unités haute et
// basse ; puis les 4 temps en colonne (graphique nu, corrigé annoté, graphique
// nu sur l'unité basse, cadre transposé), chacun avec ses captures (bouton ou
// Ctrl+V) et un lien TradingView ; enfin le récit du setup, mis en avant.
// Tout s'enregistre à la sortie du champ. Logique pure : src/lib/devoir-pur.ts.

import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type CSSProperties } from 'react'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, ImagePlus, X } from 'lucide-react'
import {
  CAPTURES_MAX_DEVOIR, UNITES, lienSaisi, nomCaptureDevoir, type Devoir, type RattachementDevoir, type TempsRempli,
} from '@/lib/devoir-pur'
import { preparerImage } from '@/components/journal-du-jour/EtudePrix'
import { FOCUS, SURFACE } from '@/components/mes-trades/commun'
import AnnoterCapture from '@/components/annotation/AnnoterCapture'

const VIOLET = '#8B5CF6'

/** Les gestes du devoir ; l'aperçu sur données fictives en passe une autre. */
export interface SourceDevoir {
  creer: (titre: string, formation: RattachementDevoir) => Promise<Devoir>
  lire: (id: string) => Promise<Devoir>
  titre: (id: string, titre: string) => Promise<Devoir>
  unites: (id: string, uniteHaute: string, uniteBasse: string) => Promise<Devoir>
  bloc: (id: string, bloc: string, texte: string) => Promise<Devoir>
  capture: (id: string, temps: string, fichier: Blob) => Promise<Devoir | 'plein'>
  retirer: (id: string, bloc: string) => Promise<Devoir>
}

async function lireReponse(r: Response): Promise<Devoir> {
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(typeof j?.error === 'string' ? j.error : `HTTP ${r.status}`)
  return j.devoir as Devoir
}

const patch = (corps: Record<string, unknown>) => fetch('/api/cours/devoir', {
  method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
})

export const SOURCE_DEVOIR_API: SourceDevoir = {
  async creer(titre, formation) {
    return lireReponse(await fetch('/api/cours/devoir', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titre, formation }),
    }))
  },
  async lire(id) {
    return lireReponse(await fetch(`/api/cours/devoir?id=${encodeURIComponent(id)}`))
  },
  async titre(id, titre) { return lireReponse(await patch({ id, titre })) },
  async unites(id, uniteHaute, uniteBasse) { return lireReponse(await patch({ id, uniteHaute, uniteBasse })) },
  async bloc(id, bloc, texte) { return lireReponse(await patch({ id, bloc, texte })) },
  async capture(id, temps, fichier) {
    const { dataUrl, mime } = await preparerImage(fichier)
    // Le même envoi que les images des notes (stockage « extension-images » du membre).
    const envoi = await fetch(`/api/notes/${encodeURIComponent(id)}/messages/upload`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl: dataUrl, path: nomCaptureDevoir(temps, Date.now(), mime) }),
    })
    if (!envoi.ok) throw new Error(envoi.status === 413 ? 'Image trop lourde.' : `HTTP ${envoi.status}`)
    const { url } = await envoi.json()
    const r = await patch({ id, temps, capture: url })
    if (r.status === 409) return 'plein'
    return lireReponse(r)
  },
  async retirer(id, bloc) {
    return lireReponse(await fetch(`/api/cours/devoir?id=${encodeURIComponent(id)}&bloc=${encodeURIComponent(bloc)}`, { method: 'DELETE' }))
  },
}

type Etat = '' | 'envoi' | 'enregistre' | 'erreur' | 'plein' | 'lien'

function LigneEtat({ etat }: { etat: Etat }) {
  if (!etat) return null
  return (
    <p className="text-[11.5px]" style={{ color: etat === 'erreur' || etat === 'lien' ? 'var(--trade-rouge)' : 'var(--node-meta)' }} aria-live="polite">
      {etat === 'envoi' && 'Enregistrement…'}
      {etat === 'enregistre' && 'Enregistré.'}
      {etat === 'plein' && `${CAPTURES_MAX_DEVOIR} captures au plus par temps.`}
      {etat === 'erreur' && 'Pas enregistré : réessaie.'}
      {etat === 'lien' && 'Ce lien n\'est pas lu : colle une adresse qui commence par https://'}
    </p>
  )
}

/**
 * Un champ enregistré à la sortie : la valeur relue du serveur ne remplace ce
 * qu'on tape que si elle a changé ailleurs.
 */
export function ChampEnregistre({ valeur, enregistrer, lien = false, multiligne = false, titre = false, rows = 2, className = '', style, placeholder, label, vide = true }: {
  valeur: string
  enregistrer: (v: string) => Promise<void>
  lien?: boolean
  multiligne?: boolean
  /** Un titre : sur une ligne logique, mais qui passe à la ligne sur un écran étroit. */
  titre?: boolean
  rows?: number
  className?: string
  style?: CSSProperties
  placeholder: string
  label: string
  /** Faux : un champ vide n'est pas enregistré (le titre anglais). */
  vide?: boolean
}) {
  const [texte, setTexte] = useState(valeur)
  const [etat, setEtat] = useState<Etat>('')
  const derniere = useRef(valeur)
  useEffect(() => {
    if (valeur !== derniere.current) { derniere.current = valeur; setTexte(valeur) }
  }, [valeur])

  const sortir = async () => {
    if (texte.trim() === derniere.current.trim()) return
    if (!vide && !texte.trim()) { setTexte(derniere.current); return }
    if (lien && texte.trim() && !lienSaisi(texte)) { setEtat('lien'); return }
    setEtat('envoi')
    try {
      await enregistrer(texte)
      derniere.current = texte
      setEtat('enregistre')
    } catch {
      setEtat('erreur')
    }
  }

  const commun = {
    value: texte,
    onBlur: sortir,
    placeholder,
    'aria-label': label,
    className: `w-full rounded-lg px-3 py-2 ${FOCUS} ${className}`,
    style: { background: 'var(--case-bg)', color: 'var(--node-title)', border: '1px solid transparent', ...style },
  }
  return (
    <div className="grid gap-1">
      {multiligne
        ? <textarea {...commun} rows={rows} onChange={ev => setTexte(ev.target.value)}
            // Un titre s'écrit sur une ligne logique : Entrée valide, le texte passe à la ligne à l'affichage.
            onKeyDown={titre ? ev => { if (ev.key === 'Enter') { ev.preventDefault(); (ev.target as HTMLTextAreaElement).blur() } } : undefined}
            className={`${commun.className} [field-sizing:content] ${titre ? 'resize-none' : 'resize-y leading-relaxed'}`} />
        : <input {...commun} onChange={ev => setTexte(ev.target.value)} inputMode={lien ? 'url' : undefined}
            onKeyDown={ev => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur() }} />}
      <LigneEtat etat={etat} />
    </div>
  )
}

export function OuvrirLien({ url, label }: { url: string; label: string }) {
  const u = lienSaisi(url)
  if (!u) return null
  return (
    <a href={u} target="_blank" rel="noreferrer" aria-label={label} title={label}
      className={`grid size-9 shrink-0 place-items-center rounded-lg hover:bg-[var(--case-bg)] ${FOCUS}`} style={{ color: 'var(--node-meta)' }}>
      <ExternalLink size={15} />
    </a>
  )
}

export default function DevoirPage({ initial, source = SOURCE_DEVOIR_API, retour = '/cours' }: {
  initial: Devoir
  source?: SourceDevoir
  retour?: string
}) {
  const [devoir, setDevoir] = useState(initial)
  const [etatUnites, setEtatUnites] = useState<Etat>('')
  useEffect(() => { setDevoir(initial) }, [initial])

  const ecrire = useCallback(async (geste: Promise<Devoir>) => { setDevoir(await geste) }, [])
  const unites = async (haute: string, basse: string) => {
    setEtatUnites('envoi')
    try { setDevoir(await source.unites(devoir.id, haute, basse)); setEtatUnites('') } catch { setEtatUnites('erreur') }
  }

  const selectStyle = { background: 'var(--case-bg)', color: 'var(--node-title)', border: '1px solid var(--node-border)' }

  return (
    <div className="flex-1 overflow-y-auto">
      <article className="mx-auto grid max-w-3xl gap-6 px-4 py-6" aria-label="Devoir">
        <header className="grid gap-3">
          <Link href={retour} className={`inline-flex w-fit items-center gap-1.5 text-[12.5px] hover:underline ${FOCUS}`} style={{ color: 'var(--node-meta)' }}>
            <ArrowLeft size={13} /> Mes cours{devoir.rattachement ? ` · ${devoir.rattachement.formation}` : ''}
          </Link>
          <p className="text-[11.5px] font-semibold uppercase tracking-wide" style={{ color: VIOLET }}>Devoir</p>
          <div className="grid gap-1.5">
            <ChampEnregistre valeur={devoir.titre} vide={false} multiligne titre rows={1} label="Titre de l'exercice, en anglais" placeholder="Titre de l'exercice, en anglais"
              className="text-[22px] font-semibold leading-tight" style={{ background: 'transparent', padding: '2px 0' }}
              enregistrer={v => ecrire(source.titre(devoir.id, v))} />
            <ChampEnregistre valeur={devoir.titreFr.texte} multiligne titre rows={1} label="Sa traduction en français" placeholder="Sa traduction en français"
              className="text-[15px]" style={{ background: 'transparent', padding: '0', color: 'var(--node-meta)' }}
              enregistrer={v => ecrire(source.bloc(devoir.id, 'titre-fr', v))} />
          </div>
          <ChampEnregistre valeur={devoir.consigne.texte} multiligne label="Consigne, facultative"
            placeholder="Consigne, facultative. Ex. : Commencer par regarder la vidéo, elle donne le contexte."
            className="text-[13.5px]" enregistrer={v => ecrire(source.bloc(devoir.id, 'consigne', v))} />
          <div className="flex items-start gap-2">
            <div className="flex-1">
              <ChampEnregistre valeur={devoir.video.texte} lien label="Lien de la vidéo, facultatif" placeholder="Lien de la vidéo, facultatif"
                className="text-[13px]" enregistrer={v => ecrire(source.bloc(devoir.id, 'video', v))} />
            </div>
            <OuvrirLien url={devoir.video.texte} label="Ouvrir la vidéo" />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px]" style={{ color: 'var(--node-meta)' }}>
            <label className="flex items-center gap-2">
              Unité haute
              <select value={devoir.uniteHaute} onChange={ev => unites(ev.target.value, devoir.uniteBasse)}
                className={`rounded-lg px-2 py-1 text-[12.5px] ${FOCUS}`} style={selectStyle}>
                {UNITES.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2">
              Unité basse
              <select value={devoir.uniteBasse} onChange={ev => unites(devoir.uniteHaute, ev.target.value)}
                className={`rounded-lg px-2 py-1 text-[12.5px] ${FOCUS}`} style={selectStyle}>
                {UNITES.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </label>
            <LigneEtat etat={etatUnites} />
          </div>
        </header>

        <ol className="grid gap-4">
          {devoir.temps.map(t => (
            <TempsBloc key={t.cle} devoir={devoir} temps={t} source={source} appliquer={setDevoir} />
          ))}
        </ol>

        <section className="grid gap-2 rounded-2xl p-4" aria-label="Le setup"
          style={{ background: `${VIOLET}14`, border: `1px solid ${VIOLET}55` }}>
          <h2 className="text-[15px] font-semibold" style={{ color: 'var(--node-title)' }}>Le setup</h2>
          <p className="text-[12.5px]" style={{ color: 'var(--node-meta)' }}>Le récit de ce que tu as vu, en 2-3 phrases.</p>
          <ChampEnregistre valeur={devoir.recit.texte} multiligne rows={3} label="Le récit du setup"
            placeholder="Ce qui s'est passé, dans l'ordre, et pourquoi le cadre tenait."
            className="text-[14px]" style={{ background: 'var(--node-bg)' }}
            enregistrer={v => ecrire(source.bloc(devoir.id, 'recit', v))} />
        </section>

        <footer className="border-t pt-3" style={{ borderColor: 'var(--node-border)' }}>
          <Link href={`/notes/${encodeURIComponent(devoir.id)}`}
            className={`inline-flex items-center gap-1.5 text-[13px] hover:underline ${FOCUS}`} style={{ color: 'var(--trade-bleu)' }}>
            <ExternalLink size={13} /> La note du devoir
          </Link>
        </footer>
      </article>
    </div>
  )
}

function TempsBloc({ devoir, temps, source, appliquer }: {
  devoir: Devoir
  temps: TempsRempli
  source: SourceDevoir
  appliquer: (d: Devoir) => void
}) {
  const [etat, setEtat] = useState<Etat>('')
  const champFichier = useRef<HTMLInputElement>(null)
  const plein = temps.captures.length >= CAPTURES_MAX_DEVOIR

  const envoyer = useCallback(async (fichiers: Blob[]) => {
    const libres = CAPTURES_MAX_DEVOIR - temps.captures.length
    if (libres <= 0) { setEtat('plein'); return }
    setEtat('envoi')
    try {
      let dernier: Devoir | null = null
      for (const f of fichiers.slice(0, libres)) {
        const r = await source.capture(devoir.id, temps.cle, f)
        if (r === 'plein') { setEtat('plein'); break }
        dernier = r
      }
      if (dernier) { appliquer(dernier); setEtat('') }
    } catch {
      setEtat('erreur')
    }
  }, [appliquer, devoir.id, source, temps.captures.length, temps.cle])

  const coller = (ev: ClipboardEvent<HTMLElement>) => {
    const images = [...ev.clipboardData.files].filter(f => f.type.startsWith('image/'))
    if (images.length === 0) return
    ev.preventDefault()
    void envoyer(images)
  }

  const retirer = async (bloc: string) => {
    try { appliquer(await source.retirer(devoir.id, bloc)); setEtat('') } catch { setEtat('erreur') }
  }

  const rempli = temps.captures.length > 0
  const nom = `${temps.numero}. ${temps.titre}, ${temps.uniteLibelle}`
  return (
    <li className="grid gap-2.5 rounded-2xl p-4" style={SURFACE} onPaste={coller} aria-label={nom}>
      <div className="flex items-start gap-2.5">
        <span className="grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold"
          style={rempli ? { background: VIOLET, color: 'white' } : { background: 'var(--case-bg)', color: 'var(--node-meta)' }}>
          {temps.numero}
        </span>
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-semibold" style={{ color: 'var(--node-title)' }}>
            {temps.titre}
            <span className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold" style={{ background: 'var(--case-bg)', color: 'var(--node-meta)' }}>
              {temps.uniteLibelle}
            </span>
          </h3>
          <p className="text-[12.5px]" style={{ color: 'var(--node-meta)' }}>{temps.consigne}</p>
        </div>
      </div>

      {temps.captures.length > 0 && (
        <div className={`grid gap-2 ${temps.captures.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {temps.captures.map((c, i) => (
            <figure key={c.id} className="relative">
              <a href={c.url} target="_blank" rel="noreferrer" className={`block ${FOCUS}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.url} alt={`${nom}, capture ${i + 1}`} loading="lazy"
                  className="w-full rounded-lg object-cover" style={{ border: '1px solid var(--node-border)' }} />
              </a>
              <AnnoterCapture src={c.url} />
              <button type="button" onClick={() => retirer(c.id)} aria-label={`Retirer la capture ${i + 1} du temps ${temps.numero}`}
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
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-[12.5px] ${temps.captures.length ? 'py-2' : 'py-6'} ${FOCUS}`}
          style={{ border: '1.5px dashed var(--node-border)', color: 'var(--node-meta)' }}>
          <ImagePlus size={15} />
          {temps.captures.length ? 'Ajouter une capture' : 'Ajouter une capture, ou colle-la ici (Ctrl+V)'}
        </button>
      )}
      <input ref={champFichier} type="file" accept="image/*" multiple hidden
        onChange={ev => { const f = [...(ev.target.files ?? [])]; ev.target.value = ''; if (f.length) void envoyer(f) }} />
      <LigneEtat etat={etat} />

      <div className="flex items-start gap-2">
        <div className="flex-1">
          <ChampEnregistre valeur={temps.lien} lien label={`Lien TradingView du temps ${temps.numero}, facultatif`} placeholder="Lien TradingView, facultatif"
            className="text-[13px]" enregistrer={async v => appliquer(await source.bloc(devoir.id, temps.cle, v))} />
        </div>
        <OuvrirLien url={temps.lien} label="Ouvrir dans TradingView" />
      </div>
    </li>
  )
}
