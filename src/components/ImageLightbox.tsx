'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from 'react'
import { ArrowUpRight, Check, Eye, EyeOff, Minus, PenLine, Pencil, Square, Trash2, Type, Undo2, X } from 'lucide-react'
import CalqueSvg, { useTaille } from '@/components/annotation/CalqueSvg'
import { annotable, annotationActive, enregistrerCalque, useCalque } from '@/lib/annotation-client'
import {
  COULEURS, COULEURS_LISTE, FORMES_MAX, TEXTE_MAX, alleger, relatif, validerForme,
  type Couleur, type Epaisseur, type Forme, type Outil, type Point,
} from '@/lib/annotation-pur'

// Voir une image en grand — indispensable pour trier des captures de charts.
// Lot A (07/12/2026) : barre d'outils au-dessus de l'image, avec « Annoter »
// (dessin léger : trait libre, flèche, zone, niveau de prix, texte court) et
// le calque montré ou caché. L'image n'est jamais modifiée : le dessin est un
// calque vectoriel rangé à part (src/lib/annotation-pur.ts).

const OUTIL_LIBELLE: Record<Outil, { nom: string; icone: ReactNode }> = {
  trait: { nom: 'Trait libre', icone: <Pencil size={16} /> },
  fleche: { nom: 'Flèche', icone: <ArrowUpRight size={16} /> },
  rect: { nom: 'Zone', icone: <Square size={16} /> },
  niveau: { nom: 'Niveau de prix', icone: <Minus size={16} /> },
  texte: { nom: 'Texte', icone: <Type size={16} /> },
}
const COULEUR_NOM: Record<Couleur, string> = { rouge: 'Rouge', vert: 'Vert', jaune: 'Jaune', bleu: 'Bleu' }

const BARRE: React.CSSProperties = {
  display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4,
  padding: 6, borderRadius: 12, background: 'rgba(20,20,24,0.92)', border: '1px solid rgba(255,255,255,0.12)',
  color: 'white', maxWidth: '96vw',
}

function Bouton({ actif, titre, onClick, children, desactive }: {
  actif?: boolean; titre: string; onClick: () => void; children: ReactNode; desactive?: boolean
}) {
  return (
    <button type="button" title={titre} aria-label={titre} aria-pressed={actif} disabled={desactive}
      onClick={e => { e.stopPropagation(); onClick() }}
      style={{
        minWidth: 36, height: 36, padding: '0 8px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        background: actif ? 'rgba(255,255,255,0.22)' : 'transparent', color: 'white', fontSize: 13,
        cursor: desactive ? 'default' : 'pointer', opacity: desactive ? 0.4 : 1, border: 'none',
      }}>
      {children}
    </button>
  )
}

const Separateur = () => <span aria-hidden style={{ width: 1, height: 22, background: 'rgba(255,255,255,0.18)', margin: '0 2px' }} />

type EnCours =
  | { t: 'trait'; p: number[] }
  | { t: 'fleche' | 'rect'; a: Point; b: Point }
  | { t: 'niveau'; y: number }

export default function ImageLightbox({ src, onClose, annoter = false }: {
  src: string | null
  onClose: () => void
  /** Ouvre directement en mode annotation. */
  annoter?: boolean
}) {
  // Une visionneuse neuve par image : rien ne passe d'une capture à l'autre.
  if (!src) return null
  return <Visionneuse key={src} src={src} onClose={onClose} annoter={annoter} />
}

function Visionneuse({ src, onClose, annoter }: { src: string; onClose: () => void; annoter: boolean }) {
  const enregistre = useCalque(src)
  const peutAnnoter = annotable(src)
  const [mode, setMode] = useState<'voir' | 'annoter'>(annoter && peutAnnoter ? 'annoter' : 'voir')
  const [visible, setVisible] = useState(true)
  const [brouillon, setBrouillon] = useState<Forme[]>([])
  const [modifie, setModifie] = useState(false)
  const [outil, setOutil] = useState<Outil>('trait')
  const [couleur, setCouleur] = useState<Couleur>('rouge')
  const [epaisseur, setEpaisseur] = useState<Epaisseur>(1)
  const [enCours, setEnCours] = useState<EnCours | null>(null)
  const [saisie, setSaisieEtat] = useState<{ a: Point; s: string } | null>(null)
  // Copie immédiate : le texte ne s'ajoute qu'une fois même si le clic et la
  // perte du focus le valident tous les deux.
  const saisieRef = useRef<{ a: Point; s: string } | null>(null)
  const setSaisie = (v: { a: Point; s: string } | null) => { saisieRef.current = v; setSaisieEtat(v) }
  const [etat, setEtat] = useState<{ sorte: 'erreur' | 'ok' | 'envoi'; texte: string } | null>(null)
  const boite = useRef<HTMLDivElement>(null)
  const taille = useTaille(boite)

  // Entrée en annotation : on part du calque enregistré.
  const commencer = useCallback(() => {
    setBrouillon(enregistre?.formes ?? [])
    setModifie(false)
    setEtat(null)
    setVisible(true)
    setMode('annoter')
  }, [enregistre])

  // Ouvert directement en annotation : le brouillon prend le calque dès qu'il est lu.
  const amorce = useRef(false)
  useEffect(() => {
    if (mode === 'annoter' && !amorce.current && enregistre) {
      amorce.current = true
      if (!modifie) setBrouillon(enregistre.formes)
    }
  }, [mode, enregistre, modifie])

  const quitterAnnotation = useCallback(() => {
    if (modifie && !window.confirm('Fermer sans enregistrer le dessin ?')) return
    setMode('voir')
    setEnCours(null)
    setSaisie(null)
    setModifie(false)
    if (annoter) onClose()
  }, [modifie, annoter, onClose])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (saisieRef.current) { setSaisie(null); return }
      if (mode === 'annoter') { quitterAnnotation(); return }
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, mode, quitterAnnotation])

  const ajouter = (f: Forme | null) => {
    if (!f) return
    setBrouillon(b => (b.length >= FORMES_MAX ? b : [...b, f]))
    setModifie(true)
  }

  const validerSaisie = () => {
    const s = saisieRef.current
    if (!s) return
    setSaisie(null)
    ajouter(validerForme({ t: 'texte', c: couleur, e: epaisseur, a: s.a, s: s.s }))
  }

  const point = (e: PE<HTMLDivElement>): Point => {
    const r = boite.current?.getBoundingClientRect() ?? { left: 0, top: 0, width: 1, height: 1 }
    return relatif(e.clientX, e.clientY, r)
  }

  const bas = (e: PE<HTMLDivElement>) => {
    e.stopPropagation()
    // Sans ceci, le focus du clic retomberait sur la page et ôterait aussitôt
    // le champ de texte qui vient de s'ouvrir.
    e.preventDefault()
    if (saisie) { validerSaisie(); return }
    const p = point(e)
    if (outil === 'texte') { setSaisie({ a: p, s: '' }); return }
    e.currentTarget.setPointerCapture(e.pointerId)
    if (outil === 'trait') setEnCours({ t: 'trait', p: [p[0], p[1]] })
    else if (outil === 'niveau') setEnCours({ t: 'niveau', y: p[1] })
    else setEnCours({ t: outil, a: p, b: p })
  }

  const deplace = (e: PE<HTMLDivElement>) => {
    if (!enCours) return
    const p = point(e)
    if (enCours.t === 'trait') setEnCours({ t: 'trait', p: [...enCours.p, p[0], p[1]] })
    else if (enCours.t === 'niveau') setEnCours({ t: 'niveau', y: p[1] })
    else setEnCours({ ...enCours, b: p })
  }

  const haut = () => {
    if (!enCours) return
    const base = { c: couleur, e: epaisseur }
    if (enCours.t === 'trait') ajouter(validerForme({ ...base, t: 'trait', p: alleger(enCours.p) }))
    else if (enCours.t === 'niveau') ajouter(validerForme({ ...base, t: 'niveau', y: enCours.y }))
    else ajouter(validerForme({ ...base, t: enCours.t, a: enCours.a, b: enCours.b }))
    setEnCours(null)
  }

  const enregistrer = async () => {
    // Un texte encore en saisie fait partie du dessin enregistré.
    const s = saisieRef.current
    const texte = s ? validerForme({ t: 'texte', c: couleur, e: epaisseur, a: s.a, s: s.s }) : null
    const formes = texte ? [...brouillon, texte] : brouillon
    if (s) { setSaisie(null); setBrouillon(formes) }
    setEtat({ sorte: 'envoi', texte: 'Enregistrement...' })
    const r = await enregistrerCalque(src, { v: 1, formes })
    if (!r.ok) { setEtat({ sorte: 'erreur', texte: r.erreur }); return }
    setModifie(false)
    setEtat({ sorte: 'ok', texte: formes.length ? 'Dessin enregistré.' : 'Dessin retiré.' })
    setMode('voir')
    if (annoter) onClose()
  }

  const formesEnregistrees = enregistre?.formes ?? []
  const enEdition = mode === 'annoter'
  const apercu: Forme | null = !enCours ? null
    : enCours.t === 'trait' ? (enCours.p.length >= 4 ? { t: 'trait', c: couleur, e: epaisseur, p: enCours.p } : null)
    : enCours.t === 'niveau' ? { t: 'niveau', c: couleur, e: epaisseur, y: enCours.y }
    : { t: enCours.t, c: couleur, e: epaisseur, a: enCours.a, b: enCours.b }
  const formes = enEdition ? (apercu ? [...brouillon, apercu] : brouillon) : visible ? formesEnregistrees : []

  return (
    <div
      onClick={e => { e.stopPropagation(); if (!enEdition) onClose() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(0,0,0,0.85)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
        padding: 8,
        cursor: enEdition ? 'default' : 'zoom-out',
      }}
    >
      <div style={BARRE} onClick={e => e.stopPropagation()} role="toolbar" aria-label="Outils de la capture">
        {!enEdition ? (
          <>
            {peutAnnoter && annotationActive() !== false && (
              <Bouton titre="Annoter la capture" onClick={commencer} desactive={enregistre === null}>
                <PenLine size={16} /> <span>Annoter</span>
              </Bouton>
            )}
            {formesEnregistrees.length > 0 && (
              <Bouton titre={visible ? 'Cacher le dessin' : 'Montrer le dessin'} onClick={() => setVisible(v => !v)} actif={!visible}>
                {visible ? <EyeOff size={16} /> : <Eye size={16} />} <span>{visible ? 'Cacher le dessin' : 'Montrer le dessin'}</span>
              </Bouton>
            )}
            <Bouton titre="Fermer" onClick={onClose}><X size={16} /></Bouton>
          </>
        ) : (
          <>
            {(Object.keys(OUTIL_LIBELLE) as Outil[]).map(o => (
              <Bouton key={o} titre={OUTIL_LIBELLE[o].nom} actif={outil === o} onClick={() => { validerSaisie(); setOutil(o) }}>
                {OUTIL_LIBELLE[o].icone}
              </Bouton>
            ))}
            <Separateur />
            {COULEURS_LISTE.map(c => (
              <Bouton key={c} titre={COULEUR_NOM[c]} actif={couleur === c} onClick={() => setCouleur(c)}>
                <span style={{ width: 16, height: 16, borderRadius: 99, background: COULEURS[c], border: '2px solid rgba(255,255,255,0.7)' }} />
              </Bouton>
            ))}
            <Separateur />
            <Bouton titre="Trait fin" actif={epaisseur === 1} onClick={() => setEpaisseur(1)}>
              <span style={{ width: 16, height: 2, borderRadius: 2, background: 'white' }} />
            </Bouton>
            <Bouton titre="Trait épais" actif={epaisseur === 2} onClick={() => setEpaisseur(2)}>
              <span style={{ width: 16, height: 5, borderRadius: 3, background: 'white' }} />
            </Bouton>
            <Separateur />
            <Bouton titre="Annuler le dernier trait" desactive={brouillon.length === 0}
              onClick={() => { setBrouillon(b => b.slice(0, -1)); setModifie(true) }}>
              <Undo2 size={16} />
            </Bouton>
            <Bouton titre="Effacer tout" desactive={brouillon.length === 0}
              onClick={() => { setBrouillon([]); setModifie(true) }}>
              <Trash2 size={16} />
            </Bouton>
            <Bouton titre="Enregistrer" onClick={enregistrer} desactive={etat?.sorte === 'envoi'}>
              <Check size={16} /> <span>Enregistrer</span>
            </Bouton>
            <Bouton titre="Fermer l'annotation" onClick={quitterAnnotation}><X size={16} /></Bouton>
          </>
        )}
      </div>

      <div ref={boite} onClick={e => { if (enEdition) e.stopPropagation() }}
        style={{ position: 'relative', lineHeight: 0, maxWidth: '96vw' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" draggable={false}
          style={{ display: 'block', maxWidth: '96vw', maxHeight: 'calc(92vh - 60px)', objectFit: 'contain', borderRadius: 8, userSelect: 'none' }} />
        <CalqueSvg formes={formes} l={taille.l} h={taille.h} />
        {enEdition && enregistre !== null && (
          <div onPointerDown={bas} onPointerMove={deplace} onPointerUp={haut} onPointerCancel={haut}
            style={{ position: 'absolute', inset: 0, touchAction: 'none', cursor: outil === 'texte' ? 'text' : 'crosshair' }} />
        )}
        {saisie && (
          <input autoFocus value={saisie.s} maxLength={TEXTE_MAX} placeholder="Texte court"
            onChange={e => setSaisie({ ...saisie, s: e.target.value })}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); validerSaisie() } }}
            onBlur={validerSaisie}
            onPointerDown={e => e.stopPropagation()}
            style={{
              position: 'absolute', left: `${saisie.a[0] * 100}%`, top: `${saisie.a[1] * 100}%`, transform: 'translateY(-50%)',
              lineHeight: 'normal', fontSize: 14, padding: '4px 6px', borderRadius: 6, minWidth: 140, maxWidth: '60%',
              background: 'rgba(0,0,0,0.8)', color: COULEURS[couleur], border: `1px solid ${COULEURS[couleur]}`, outline: 'none',
            }} />
        )}
      </div>

      {etat && (
        <p role="status" onClick={e => e.stopPropagation()}
          style={{ fontSize: 13, color: etat.sorte === 'erreur' ? '#fca5a5' : 'rgba(255,255,255,0.8)', margin: 0 }}>
          {etat.texte}
        </p>
      )}
    </div>
  )
}
