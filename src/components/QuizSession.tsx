'use client'

// Le quiz du jour (lot 6, 07/12/2026). Le geste vient d'AnimeSwipe, l'app
// perso de Brice : une carte qu'on balaie, un retour immédiat, une petite
// célébration en fin de session, des médailles. Redessiné ici sans
// framer-motion (absent du Journal) : glisser au pointeur et transitions CSS,
// dans la DA du Journal (variables --node-*, --canvas-bg, pilules flottantes).
//
// Question « phrase » : retourner la carte (Espace), lire SA phrase, puis
// balayer à droite « je savais » ou à gauche « à revoir » (boutons et flèches
// aussi). Question « concept » : un choix parmi ses tags (touches 1 à 4),
// corrigé tout seul, puis on passe (Entrée ou flèche droite).
//
// Lot B : une carte de notes de cours n'a pas de capture. Elle montre la leçon
// ou l'épisode et le début de sa phrase (« Complète ta phrase »), puis SON
// texte au retournement ; même geste que la question « phrase ».

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, Flame, RotateCcw, Sparkles, Star } from 'lucide-react'
import {
  FILTRES_QUIZ, MEDAILLES, POINTS_A_REVOIR, POINTS_SU, libelleCartes, medaillesDe, medaillesFranchies, prochaineMedaille, profilApres, serieEnCours,
  type FiltreQuiz, type Medaille, type ProfilQuiz, type QuestionQuiz,
} from '@/lib/quiz-pur'

export interface SessionQuizClient {
  jour: string
  questions: QuestionQuiz[]
  profil: ProfilQuiz
  enregistre: boolean
  captures: number
  /** Lot B : les blocs de notes de cours qui peuvent faire une carte. */
  cours?: number
  filtre?: FiltreQuiz
}

const VERT = '#16a34a'
const AMBRE = '#d97706'
const ROUGE = '#dc2626'
const SEUIL_BALAYAGE = 110

const dateCourte = (jour: string | null) => {
  if (!jour) return ''
  const [a, m, j] = jour.split('-')
  return `${j}/${m}/${a}`
}

function Sceau({ medaille, taille = 44, eteinte = false }: { medaille: Medaille; taille?: number; eteinte?: boolean }) {
  return (
    <span
      title={`${medaille.nom} : ${medaille.seuil} cartes sues`}
      style={{
        width: taille, height: taille, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: eteinte ? 'var(--float-bg)' : `radial-gradient(circle at 32% 28%, #fff8 0, transparent 38%), linear-gradient(135deg, ${medaille.couleur}, ${medaille.couleur}aa)`,
        border: eteinte ? '1px dashed var(--float-border)' : `2px solid ${medaille.couleur}`,
        boxShadow: eteinte ? 'none' : `0 2px 8px ${medaille.couleur}55`,
        color: eteinte ? 'var(--node-meta)' : '#fff', fontSize: taille * 0.3, fontWeight: 700, flexShrink: 0,
      }}
    >
      {medaille.seuil}
    </span>
  )
}

export default function QuizSession({ initial, apercu = false }: { initial: SessionQuizClient; apercu?: boolean }) {
  const { questions, jour } = initial
  const [rang, setRang] = useState(0)
  const [retournee, setRetournee] = useState(false)
  const [choix, setChoix] = useState<string | null>(null)
  const [dx, setDx] = useState(0)
  const [sortie, setSortie] = useState<'gauche' | 'droite' | null>(null)
  const [profil, setProfil] = useState<ProfilQuiz>(initial.profil)
  const [bilan, setBilan] = useState({ sues: 0, revoir: 0, points: 0 })
  const [gagnees, setGagnees] = useState<Medaille[]>([])
  const [eclat, setEclat] = useState<{ texte: string; couleur: string; id: number } | null>(null)
  const depart = useRef<{ x: number; id: number } | null>(null)
  const [glisse, setGlisse] = useState(false)
  const verrou = useRef(false)

  const q: QuestionQuiz | undefined = questions[rang]
  const fini = questions.length > 0 && rang >= questions.length
  const serie = serieEnCours(profil, jour)

  const passer = useCallback(() => {
    setRang(r => r + 1)
    setRetournee(false)
    setChoix(null)
    setDx(0)
    setSortie(null)
    verrou.current = false
  }, [])

  const retenir = useCallback((question: QuestionQuiz, su: boolean) => {
    const avant = profil
    const local = profilApres(avant, su, jour)
    setProfil(local)
    setBilan(b => ({ sues: b.sues + (su ? 1 : 0), revoir: b.revoir + (su ? 0 : 1), points: b.points + (su ? POINTS_SU : POINTS_A_REVOIR) }))
    const franchies = medaillesFranchies(avant.sues, local.sues)
    if (franchies.length) setGagnees(g => [...g, ...franchies])
    setEclat({ texte: `+${su ? POINTS_SU : POINTS_A_REVOIR}`, couleur: su ? VERT : AMBRE, id: Date.now() })
    if (apercu || !initial.enregistre) return
    fetch('/api/quiz', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId: question.messageId, type: question.type, su }),
    })
      .then(r => (r.ok ? r.json() : null))
      .then((r: { profil?: ProfilQuiz } | null) => { if (r?.profil) setProfil(r.profil) })
      .catch(() => {})
  }, [apercu, initial.enregistre, jour, profil])

  // Question « phrase » : la réponse part avec la carte.
  const repondrePhrase = useCallback((su: boolean) => {
    if (!q || q.type !== 'phrase' || !retournee || verrou.current) return
    verrou.current = true
    retenir(q, su)
    setSortie(su ? 'droite' : 'gauche')
    window.setTimeout(passer, 260)
  }, [passer, q, retenir, retournee])

  // Question « concept » : on choisit, la correction s'affiche, puis on passe.
  const choisir = useCallback((c: string) => {
    if (!q || q.type !== 'concept' || choix) return
    setChoix(c)
    retenir(q, c === q.bonne)
  }, [choix, q, retenir])

  const suivante = useCallback(() => {
    if (!q || q.type !== 'concept' || !choix || verrou.current) return
    verrou.current = true
    setSortie(choix === q.bonne ? 'droite' : 'gauche')
    window.setTimeout(passer, 260)
  }, [choix, passer, q])

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (!q || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (q.type === 'phrase') {
        if (!retournee && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); setRetournee(true) }
        else if (retournee && e.key === 'ArrowRight') repondrePhrase(true)
        else if (retournee && e.key === 'ArrowLeft') repondrePhrase(false)
      } else {
        const n = Number(e.key)
        if (!choix && Number.isInteger(n) && n >= 1 && q.choix && n <= q.choix.length) choisir(q.choix[n - 1])
        else if (choix && (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === ' ')) { e.preventDefault(); suivante() }
      }
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [choix, choisir, q, repondrePhrase, retournee, suivante])

  useEffect(() => {
    if (!eclat) return
    const t = window.setTimeout(() => setEclat(null), 900)
    return () => window.clearTimeout(t)
  }, [eclat])

  // Le balayage n'est ouvert qu'une fois la réponse visible.
  const balayable = !!q && (q.type === 'phrase' ? retournee : !!choix)
  const surPointeurBas = (e: React.PointerEvent) => {
    if (!balayable || sortie || (e.target as HTMLElement).closest('button')) return
    depart.current = { x: e.clientX, id: e.pointerId }
    setGlisse(true)
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const surPointeurBouge = (e: React.PointerEvent) => {
    if (depart.current?.id === e.pointerId) setDx(e.clientX - depart.current.x)
  }
  const surPointeurHaut = (e: React.PointerEvent) => {
    if (depart.current?.id !== e.pointerId) return
    depart.current = null
    setGlisse(false)
    if (Math.abs(dx) < SEUIL_BALAYAGE) { setDx(0); return }
    if (q?.type === 'phrase') repondrePhrase(dx > 0)
    else suivante()
  }

  const transformation = sortie
    ? `translateX(${sortie === 'droite' ? 640 : -640}px) rotate(${sortie === 'droite' ? 18 : -18}deg)`
    : `translateX(${dx}px) rotate(${dx / 22}deg)`
  const versDroite = Math.max(0, Math.min(1, dx / SEUIL_BALAYAGE))
  const versGauche = Math.max(0, Math.min(1, -dx / SEUIL_BALAYAGE))

  const medaillesTenues = useMemo(() => medaillesDe(profil.sues), [profil.sues])
  const suivanteMedaille = prochaineMedaille(profil.sues)

  const enTete = (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginBottom: 18 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--node-title)', margin: 0 }}>Quiz du jour</h1>
        <p style={{ fontSize: 13, color: 'var(--node-meta)', margin: '4px 0 0' }}>Tes captures, tes phrases, tes concepts, tes notes de cours. Ce que tu as vu et écrit toi-même.</p>
        {!apercu && (
          <nav aria-label="Filtrer les cartes" style={{ display: 'flex', gap: 6, marginTop: 10 }}>
            {FILTRES_QUIZ.map(f => {
              const actif = (initial.filtre ?? 'tout') === f.cle
              return (
                <Link key={f.cle} href={f.cle === 'tout' ? '/quiz' : `/quiz?filtre=${f.cle}`} aria-current={actif ? 'page' : undefined}
                  className="canvas-float-pill"
                  style={{
                    padding: '4px 10px', fontSize: 12, textDecoration: 'none',
                    color: actif ? 'var(--canvas-bg)' : 'var(--node-title)', background: actif ? 'var(--node-title)' : undefined,
                  }}
                >
                  {f.libelle}
                </Link>
              )
            })}
          </nav>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="canvas-float-pill" title="Jours de suite avec au moins une carte" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', fontSize: 12, color: 'var(--node-title)' }}>
          <Flame size={14} style={{ color: serie > 0 ? '#ea580c' : 'var(--node-meta)' }} /> {serie} j
        </span>
        <span className="canvas-float-pill" title="Points" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', fontSize: 12, color: 'var(--node-title)' }}>
          <Star size={14} style={{ color: '#d4a017' }} /> {profil.points}
        </span>
        <span className="canvas-float-pill" title={suivanteMedaille ? `Prochaine médaille : ${suivanteMedaille.medaille.nom}, encore ${libelleCartes(suivanteMedaille.reste)} à savoir` : 'Toutes les médailles'} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px' }}>
          {MEDAILLES.map(m => <Sceau key={m.seuil} medaille={m} taille={20} eteinte={!medaillesTenues.includes(m)} />)}
        </span>
      </div>
    </div>
  )

  const avertissement = !initial.enregistre && !apercu && (
    <p style={{ fontSize: 12, color: 'var(--node-meta)', textAlign: 'center', margin: '14px 0 0' }}>
      Ta progression n&apos;est pas encore retenue : la mise à jour de la base arrive.
    </p>
  )

  // ── Aucune carte ──
  if (questions.length === 0) {
    return (
      <div style={{ maxWidth: 620, margin: '0 auto', padding: '32px 20px' }}>
        {enTete}
        <div className="canvas-float-pill" style={{ borderRadius: 16, padding: '36px 28px', textAlign: 'center' }}>
          <Check size={26} style={{ color: VERT, display: 'block', margin: '0 auto' }} />
          <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--node-title)', margin: '10px 0 6px' }}>
            {initial.captures === 0 ? 'Pas encore de carte' : 'Rien à revoir aujourd’hui'}
          </p>
          <p style={{ fontSize: 13, color: 'var(--node-preview)', margin: 0, lineHeight: 1.6 }}>
            {initial.captures === 0
              ? (initial.filtre === 'cours'
                ? 'Ces cartes se nourrissent de tes notes de cours : ce que tu écris sous une leçon, un épisode ou dans un devoir. Écris une phrase de toi, et elle viendra ici.'
                : 'Le quiz se nourrit de tes captures qui portent une phrase de toi ou un tag de concept, et de tes notes de cours. Écris une phrase sous une capture ou une leçon, et elle viendra ici.')
              : 'Tes cartes reviendront à leur date. Reviens demain pour garder ta série.'}
          </p>
          <Link href="/" style={{ display: 'inline-block', marginTop: 18, fontSize: 13, color: 'var(--node-title)' }}>Retour à l&apos;accueil</Link>
        </div>
        {avertissement}
      </div>
    )
  }

  // ── Fin de session : la célébration ──
  if (fini) {
    return (
      <div style={{ maxWidth: 620, margin: '0 auto', padding: '32px 20px' }}>
        {enTete}
        <div className="canvas-float-pill quiz-celebration" style={{ borderRadius: 18, padding: '34px 28px', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className="quiz-eclat" style={{
              left: `${6 + ((i * 67) % 88)}%`, animationDelay: `${(i % 7) * 70}ms`,
              background: ['#16a34a', '#d4a017', '#3b82f6', '#ea580c'][i % 4],
            }} />
          ))}
          <Sparkles size={26} style={{ color: '#d4a017', display: 'block', margin: '0 auto' }} />
          <p style={{ fontSize: 18, fontWeight: 700, color: 'var(--node-title)', margin: '10px 0 4px' }}>Session terminée</p>
          <p style={{ fontSize: 13, color: 'var(--node-preview)', margin: 0 }}>
            {bilan.sues} sur {questions.length} sues, {libelleCartes(bilan.revoir)} à revoir. +{bilan.points} points.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 22, margin: '22px 0 6px' }}>
            <div><div style={{ fontSize: 22, fontWeight: 700, color: 'var(--node-title)' }}>{serie}</div><div style={{ fontSize: 11, color: 'var(--node-meta)' }}>jours de suite</div></div>
            <div><div style={{ fontSize: 22, fontWeight: 700, color: 'var(--node-title)' }}>{profil.points}</div><div style={{ fontSize: 11, color: 'var(--node-meta)' }}>points</div></div>
            <div><div style={{ fontSize: 22, fontWeight: 700, color: 'var(--node-title)' }}>{profil.sues}</div><div style={{ fontSize: 11, color: 'var(--node-meta)' }}>cartes sues</div></div>
          </div>
          {gagnees.length > 0 && (
            <div style={{ marginTop: 16 }}>
              {gagnees.map(m => (
                <div key={m.seuil} style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '8px 14px', borderRadius: 12, background: 'var(--canvas-bg)' }}>
                  <Sceau medaille={m} />
                  <span style={{ fontSize: 13, color: 'var(--node-title)', textAlign: 'left' }}>Médaille {m.nom}<br /><span style={{ color: 'var(--node-meta)', fontSize: 12 }}>{m.seuil} cartes sues</span></span>
                </div>
              ))}
            </div>
          )}
          {suivanteMedaille && (
            <p style={{ fontSize: 12, color: 'var(--node-meta)', margin: '14px 0 0' }}>
              Encore {libelleCartes(suivanteMedaille.reste)} à savoir pour la médaille {suivanteMedaille.medaille.nom}.
            </p>
          )}
          <Link href="/" style={{ display: 'inline-block', marginTop: 20, fontSize: 13, color: 'var(--node-title)' }}>Retour à l&apos;accueil</Link>
        </div>
        {avertissement}
      </div>
    )
  }

  if (!q) return null
  const juste = choix !== null && choix === q.bonne

  return (
    <div style={{ maxWidth: 620, margin: '0 auto', padding: '32px 20px' }}>
      {enTete}

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div style={{ flex: 1, height: 4, borderRadius: 4, background: 'var(--float-bg)', overflow: 'hidden' }}>
          <div style={{ width: `${(rang / questions.length) * 100}%`, height: '100%', background: 'var(--node-title)', transition: 'width 300ms ease' }} />
        </div>
        <span style={{ fontSize: 12, color: 'var(--node-meta)', fontVariantNumeric: 'tabular-nums' }}>{rang + 1} / {questions.length}</span>
      </div>

      <div style={{ position: 'relative' }}>
        {/* La carte d'après, glissée derrière : la pile se lit comme une pile. */}
        {rang + 1 < questions.length && (
          <div aria-hidden className="canvas-float-pill" style={{ position: 'absolute', inset: 0, borderRadius: 18, transform: 'translateY(10px) scale(0.96)', opacity: 0.6 }} />
        )}
        <div
          onPointerDown={surPointeurBas}
          onPointerMove={surPointeurBouge}
          onPointerUp={surPointeurHaut}
          onPointerCancel={() => { depart.current = null; setGlisse(false); setDx(0) }}
          className="canvas-float-pill"
          style={{
            position: 'relative', borderRadius: 18, padding: 14, touchAction: balayable ? 'pan-y' : 'auto',
            cursor: balayable ? 'grab' : 'default', userSelect: 'none',
            transform: transformation, opacity: sortie ? 0 : 1,
            transition: glisse ? 'none' : 'transform 260ms ease, opacity 260ms ease',
          }}
        >
          {balayable && (
            <>
              <span style={{ position: 'absolute', top: 22, left: 22, zIndex: 2, padding: '4px 10px', borderRadius: 8, border: `2px solid ${AMBRE}`, color: AMBRE, fontWeight: 700, fontSize: 13, opacity: versGauche, transform: 'rotate(-8deg)', background: 'var(--float-bg)' }}>
                {q.type === 'phrase' ? 'À REVOIR' : 'SUIVANTE'}
              </span>
              <span style={{ position: 'absolute', top: 22, right: 22, zIndex: 2, padding: '4px 10px', borderRadius: 8, border: `2px solid ${VERT}`, color: VERT, fontWeight: 700, fontSize: 13, opacity: versDroite, transform: 'rotate(8deg)', background: 'var(--float-bg)' }}>
                {q.type === 'phrase' ? 'JE SAVAIS' : 'SUIVANTE'}
              </span>
            </>
          )}
          {eclat && (
            <span key={eclat.id} className="quiz-points" style={{ color: eclat.couleur }}>{eclat.texte}</span>
          )}

          {q.image ? (
            <div style={{ borderRadius: 12, overflow: 'hidden', background: '#0b0d10', display: 'flex', alignItems: 'center', justifyContent: 'center', height: 320 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={q.image} alt="Ta capture" draggable={false} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', pointerEvents: 'none' }} />
            </div>
          ) : (
            <div style={{ borderRadius: 12, background: 'var(--canvas-bg)', padding: '22px 20px', minHeight: 170, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--node-meta)' }}>
                <BookOpen size={14} style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.contexte ?? q.noteTitre}</span>
              </div>
              <p style={{ fontSize: 17, lineHeight: 1.55, color: 'var(--node-title)', margin: 0, fontStyle: 'italic' }}>
                « {q.amorce} … »
              </p>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, margin: '10px 2px 0', fontSize: 11, color: 'var(--node-meta)' }}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.noteTitre}{q.jour && !q.noteTitre.includes(dateCourte(q.jour)) ? `, ${dateCourte(q.jour)}` : ''}</span>
            <span style={{ flexShrink: 0 }}>{q.nouvelle ? 'Nouvelle carte' : `Boîte ${q.boite}`}</span>
          </div>

          <p style={{ fontSize: 16, fontWeight: 600, color: 'var(--node-title)', margin: '14px 2px 12px' }}>
            {q.genre === 'cours' ? 'Complète ta phrase. Qu’avais-tu écrit ?' : q.type === 'phrase' ? 'Qu’est-ce que tu y voyais ?' : 'Quel concept ?'}
          </p>

          {q.type === 'phrase' && !retournee && (
            <button onClick={() => setRetournee(true)} style={{ width: '100%', padding: '12px', borderRadius: 10, border: '1px solid var(--float-border)', background: 'var(--canvas-bg)', color: 'var(--node-title)', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <RotateCcw size={15} /> Retourner la carte <span style={{ fontSize: 11, color: 'var(--node-meta)' }}>(Espace)</span>
            </button>
          )}

          {q.type === 'phrase' && retournee && (
            <>
              <div className="quiz-retournee" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--canvas-bg)', borderLeft: '3px solid var(--node-title)' }}>
                <div style={{ fontSize: 11, color: 'var(--node-meta)', marginBottom: 4 }}>{q.genre === 'cours' ? 'Ce que tu avais écrit' : 'Ta phrase'}</div>
                <p style={{ fontSize: 14, color: 'var(--node-title)', margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{q.phrase}</p>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                <button onClick={() => repondrePhrase(false)} style={{ flex: 1, padding: '11px', borderRadius: 10, border: `1px solid ${AMBRE}66`, background: 'transparent', color: AMBRE, fontSize: 14, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <ArrowLeft size={15} /> À revoir
                </button>
                <button onClick={() => repondrePhrase(true)} style={{ flex: 1, padding: '11px', borderRadius: 10, border: `1px solid ${VERT}66`, background: 'transparent', color: VERT, fontSize: 14, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  Je savais <ArrowRight size={15} />
                </button>
              </div>
            </>
          )}

          {q.type === 'concept' && q.choix && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {q.choix.map((c, i) => {
                  const bon = choix !== null && c === q.bonne
                  const faux = choix === c && !bon
                  return (
                    <button key={c} onClick={() => choisir(c)} disabled={choix !== null}
                      style={{
                        padding: '11px 12px', borderRadius: 10, textAlign: 'left', fontSize: 14, cursor: choix ? 'default' : 'pointer',
                        border: `1px solid ${bon ? VERT : faux ? ROUGE : 'var(--float-border)'}`,
                        background: bon ? `${VERT}1a` : faux ? `${ROUGE}14` : 'var(--canvas-bg)',
                        color: bon ? VERT : faux ? ROUGE : 'var(--node-title)', fontWeight: bon || faux ? 600 : 400,
                        opacity: choix && !bon && !faux ? 0.55 : 1, transition: 'all 180ms ease',
                      }}
                    >
                      <span style={{ fontSize: 11, color: 'var(--node-meta)', marginRight: 8 }}>{i + 1}</span>{c}
                    </button>
                  )
                })}
              </div>
              {choix && (
                <div className="quiz-retournee" style={{ marginTop: 12 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, color: juste ? VERT : ROUGE, margin: '0 0 8px' }}>
                    {juste ? 'Juste.' : `C’était ${q.bonne}.`}
                  </p>
                  {q.phrase && (
                    <div style={{ padding: '10px 14px', borderRadius: 10, background: 'var(--canvas-bg)', borderLeft: '3px solid var(--node-title)' }}>
                      <div style={{ fontSize: 11, color: 'var(--node-meta)', marginBottom: 4 }}>Ta phrase</div>
                      <p style={{ fontSize: 14, color: 'var(--node-title)', margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{q.phrase}</p>
                    </div>
                  )}
                  <button onClick={suivante} style={{ width: '100%', marginTop: 12, padding: '11px', borderRadius: 10, border: '1px solid var(--float-border)', background: 'var(--canvas-bg)', color: 'var(--node-title)', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                    Suivante <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <p style={{ fontSize: 11, color: 'var(--node-meta)', textAlign: 'center', margin: '18px 0 0' }}>
        {q.type === 'phrase'
          ? (retournee ? 'Balaie à droite si tu savais, à gauche pour la revoir demain. Flèches du clavier aussi.' : 'Réfléchis d’abord, puis retourne la carte.')
          : (choix ? 'Entrée ou flèche droite pour passer.' : 'Touches 1 à 4 pour choisir.')}
      </p>
      {avertissement}
    </div>
  )
}
