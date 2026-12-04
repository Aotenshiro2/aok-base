'use client'

// « Où tu butes » (couche friction, SPEC §11.8), sorti de ConceptStudy le 03/12/2026
// pour le retour de Brice du 30/11 : « pouvoir cliquer une friction pour ouvrir la
// note, et juger sa pertinence » (« j'ai forcé le trade » n'a souvent rien à voir
// avec le concept). Toute la carte ouvre la séance ; « Pas lié à ce concept » la
// range sous la liste, et la cause dominante se recalcule sans elle. Le choix est
// gardé dans ce navigateur (localStorage, par concept) : aucune table avant la bêta.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { separerPertinentes, dominanteDesLignes, type Cause } from '@/lib/concepts/friction-pur'

const COULEUR_GRADE: Record<string, string> = { A: '#22c55e', B: '#f59e0b', C: '#ef4444', D: '#991b1b' }
const NOM_CAUSE: Record<string, string> = { technique: 'Technique', connaissance: 'Connaissance', emotionnel: 'Émotionnel' }
const NOM_CAUSE_MINUSCULE: Record<string, string> = { technique: 'technique', connaissance: 'de connaissance', emotionnel: 'émotionnelle' }

export type LigneFriction = {
  id: string; grade: string; phrase: string
  cause: Cause | null
  seanceId: string | null; seanceTitre: string | null; date: string | null
}

const cle = (conceptId: string) => `journal:frictions-ecartees:${conceptId}`

function lire(conceptId: string): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(cle(conceptId)) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch { return [] }
}

export default function OuTuButes({ conceptId, lignes }: { conceptId: string; lignes: LigneFriction[] }) {
  const [ecartees, setEcartees] = useState<string[]>([])
  const [voirEcartees, setVoirEcartees] = useState(false)
  useEffect(() => { setEcartees(lire(conceptId)) }, [conceptId])

  const basculer = (id: string) => {
    const suivant = ecartees.includes(id) ? ecartees.filter(x => x !== id) : [...ecartees, id]
    setEcartees(suivant)
    try { window.localStorage.setItem(cle(conceptId), JSON.stringify(suivant)) } catch { /* rien à garder */ }
  }

  if (lignes.length === 0) return null
  const { pertinentes, ecartees: horsSujet } = separerPertinentes(lignes, ecartees)
  const dominante = dominanteDesLignes(pertinentes)

  const carte = (l: LigneFriction, ecartee: boolean) => {
    const contenu = (
      <>
        <span className={`text-[10px] font-bold min-w-5 h-5 px-0.5 rounded-full flex items-center justify-center flex-shrink-0 ${l.grade[0] === 'D' ? 'text-[#991b1b] dark:text-red-300' : ''}`} style={{ background: `${COULEUR_GRADE[l.grade[0]] ?? '#ef4444'}22`, color: l.grade[0] === 'D' ? undefined : COULEUR_GRADE[l.grade[0]] ?? '#ef4444' }}>
          {l.grade.replace('-', '−')}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-relaxed" style={{ color: 'var(--node-preview)' }}>
            {l.phrase || <span style={{ color: 'var(--node-meta)' }}>Sans phrase.</span>}
          </p>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--node-meta)' }}>
            {l.cause && <>{NOM_CAUSE[l.cause]} · </>}
            {l.seanceTitre || 'Séance'}
            {l.date && <> · {l.date}</>}
          </p>
        </div>
      </>
    )
    return (
      <div key={l.id} className="flex items-stretch rounded-xl overflow-hidden" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)', opacity: ecartee ? 0.6 : 1 }}>
        {l.seanceId
          ? <Link href={`/notes/${l.seanceId}`} className="flex gap-2.5 px-3 py-2.5 flex-1 min-w-0 hover:bg-black/5 dark:hover:bg-white/5" title="Ouvrir la séance">{contenu}</Link>
          : <div className="flex gap-2.5 px-3 py-2.5 flex-1 min-w-0">{contenu}</div>}
        <button type="button" onClick={() => basculer(l.id)}
          className="touch-target text-[11px] px-2.5 flex-shrink-0" style={{ color: 'var(--node-meta)', borderLeft: '1px solid var(--node-border)' }}
          title={ecartee ? 'Remettre dans la liste' : 'Cette friction ne parle pas de ce concept'}>
          {ecartee ? 'Remettre' : 'Pas lié'}
        </button>
      </div>
    )
  }

  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-1">
        <AlertTriangle size={16} style={{ color: '#ef4444' }} />
        <h2 className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>Où tu butes</h2>
        <span className="text-[11px]" style={{ color: 'var(--node-meta)' }}>{pertinentes.length}</span>
      </div>
      <p className="text-[12px] mb-3" style={{ color: 'var(--node-meta)' }}>
        {dominante
          ? <>Sur ce concept, quand ça casse, la cause que tu relèves le plus souvent est <strong style={{ color: 'var(--node-title)' }}>{NOM_CAUSE_MINUSCULE[dominante]}</strong>.</>
          : <>Tes jugements C sur les séances de ce concept, avec ce que tu as écrit.</>}
        {' '}Un clic ouvre la séance ; « Pas lié » écarte une friction qui ne parle pas de ce concept.
      </p>
      <div className="space-y-2">
        {pertinentes.map(l => carte(l, false))}
      </div>
      {horsSujet.length > 0 && (
        <div className="mt-2">
          <button type="button" onClick={() => setVoirEcartees(v => !v)} className="touch-target text-[11px]" style={{ color: 'var(--node-meta)' }}>
            {voirEcartees ? 'Masquer' : 'Voir'} {horsSujet.length > 1 ? `les ${horsSujet.length} frictions écartées` : 'la friction écartée'}
          </button>
          {voirEcartees && <div className="space-y-2 mt-1.5">{horsSujet.map(l => carte(l, true))}</div>}
        </div>
      )}
    </div>
  )
}
