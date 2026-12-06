'use client'

// Glossaire, V2 (01/12/2026) : sur la page d'un concept, la carte « Dans le
// glossaire » quand le nom du concept correspond à un terme validé (nom,
// synonyme ou nom anglais). Les pages et les leçons s'ouvrent dans le glossaire,
// filtrées par l'accès du membre.
//
// Sigles (04/12/2026, note de Brice sur les acronymes) : quand le nom du concept
// est un sigle reconnu par un synonyme (« PP », « OB »), la carte demande au
// membre, une fois, ce que le sigle veut dire POUR LUI. Sa réponse ne vaut que
// pour lui et ce concept (table TagSens). Sens du glossaire choisi : ce terme
// seul ; « Autre chose » : son texte, plus de définition de l'Académie. Table
// absente : pas de question, la carte d'avant (src/lib/sens-sigles-pur.ts).
import { useState } from 'react'
import Link from 'next/link'
import { BookA } from 'lucide-react'
import type { TermeGlossaire } from '@/lib/glossaire-pur'
import { affichageSens, ligneDeDefinition, SENS_LIBRE_MAX, type ReponseSens } from '@/lib/sens-sigles-pur'

export type SensDuConcept = {
  tagId: string
  nom: string
  tablePresente: boolean
  reponse: ReponseSens | null
}

const META = { color: 'var(--node-meta)' }
const CADRE = { background: 'var(--node-bg)', border: '1px solid var(--node-border)' }

function Terme({ terme }: { terme: TermeGlossaire }) {
  return (
    <div className="rounded-2xl px-4 py-3" style={CADRE}>
      <p className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>{terme.terme}</p>
      <p className="text-[13px] leading-relaxed mt-1" style={{ color: 'var(--node-preview)' }}>{terme.definition}</p>
      <Link href={`/glossaire?t=${terme.id}`} className="text-xs font-semibold inline-flex items-center gap-1 mt-2 hover:underline" style={{ color: '#8B5CF6' }}>
        <BookA size={12} /> {terme.nbPages > 0 ? 'L’explication et les pages du PDF' : 'Voir dans le glossaire'}
      </Link>
    </div>
  )
}

function Changer({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-[11px] hover:underline ml-2 normal-case tracking-normal" style={META}>
      changer
    </button>
  )
}

export default function CarteGlossaire({ termes, sens }: { termes: TermeGlossaire[]; sens?: SensDuConcept }) {
  const [reponse, setReponse] = useState<ReponseSens | null>(sens?.reponse ?? null)
  const [enQuestion, setEnQuestion] = useState(false)
  const [libreOuvert, setLibreOuvert] = useState(false)
  const [libre, setLibre] = useState(sens?.reponse?.sensLibre ?? '')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  if (!termes.length) return null

  const aff = affichageSens({
    nom: sens?.nom ?? '',
    termesDuNom: termes,
    reponse,
    tablePresente: !!sens?.tablePresente,
  })

  async function repondre(corps: { termeId: string } | { sensLibre: string }) {
    if (!sens || envoi) return
    setEnvoi(true)
    setErreur(null)
    try {
      const r = await fetch(`/api/tags/${sens.tagId}/sens`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corps),
      })
      const j = await r.json().catch(() => null)
      if (!r.ok || !j?.reponse) throw new Error()
      setReponse(j.reponse as ReponseSens)
      setEnQuestion(false)
      setLibreOuvert(false)
    } catch {
      setErreur('Pas enregistré, réessaie dans un instant.')
    } finally {
      setEnvoi(false)
    }
  }

  const question = aff.mode !== 'normal' && (aff.mode === 'question' || enQuestion)

  return (
    <div className="mt-10">
      {question && (
        <div className="rounded-2xl px-4 py-3 mb-4" style={CADRE}>
          <p className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>
            Pour toi, « {sens?.nom.trim()} », c’est :
          </p>
          <div className="flex flex-col gap-2 mt-2">
            {aff.termes.map(t => (
              <button
                key={t.id}
                type="button"
                disabled={envoi}
                onClick={() => repondre({ termeId: t.id })}
                className="text-left rounded-xl px-3 py-2 hover:opacity-80 disabled:opacity-50"
                style={{ border: '1px solid var(--node-border)' }}
              >
                <span className="text-[13px] font-semibold" style={{ color: 'var(--node-title)' }}>{t.terme}</span>
                <span className="block text-xs mt-0.5" style={{ color: 'var(--node-preview)' }}>{ligneDeDefinition(t.definition)}</span>
              </button>
            ))}
            {!libreOuvert ? (
              <button
                type="button"
                disabled={envoi}
                onClick={() => setLibreOuvert(true)}
                className="text-left rounded-xl px-3 py-2 text-[13px] font-semibold hover:opacity-80 disabled:opacity-50"
                style={{ border: '1px dashed var(--node-border)', color: 'var(--node-title)' }}
              >
                Autre chose
              </button>
            ) : (
              <form
                className="flex gap-2"
                onSubmit={e => { e.preventDefault(); if (libre.trim()) repondre({ sensLibre: libre }) }}
              >
                <input
                  autoFocus
                  value={libre}
                  maxLength={SENS_LIBRE_MAX}
                  onChange={e => setLibre(e.target.value)}
                  placeholder="Qu’est-ce que ça veut dire pour toi ?"
                  className="flex-1 rounded-xl px-3 py-2 text-[13px] bg-transparent outline-none"
                  style={{ border: '1px solid var(--node-border)', color: 'var(--node-title)' }}
                />
                <button
                  type="submit"
                  disabled={envoi || !libre.trim()}
                  className="rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  style={{ background: '#8B5CF6' }}
                >
                  Enregistrer
                </button>
              </form>
            )}
          </div>
          {enQuestion && (
            <button type="button" onClick={() => { setEnQuestion(false); setLibreOuvert(false) }} className="text-[11px] hover:underline mt-2" style={META}>
              Annuler
            </button>
          )}
          {erreur && <p className="text-xs mt-2" style={{ color: '#ef4444' }}>{erreur}</p>}
        </div>
      )}

      {aff.mode === 'libre' && !enQuestion ? (
        <>
          <p className="text-[11px] uppercase tracking-wide mb-2" style={META}>
            Ce que « {sens?.nom.trim()} » veut dire pour toi
            <Changer onClick={() => setEnQuestion(true)} />
          </p>
          <div className="rounded-2xl px-4 py-3" style={CADRE}>
            <p className="text-[13px] leading-relaxed" style={{ color: 'var(--node-preview)' }}>
              <span className="font-semibold" style={{ color: 'var(--node-title)' }}>Pour toi : </span>{aff.texte}
            </p>
          </div>
        </>
      ) : aff.mode === 'choisi' && !enQuestion ? (
        <>
          <p className="text-[11px] uppercase tracking-wide mb-2" style={META}>
            Dans le glossaire
            <Changer onClick={() => setEnQuestion(true)} />
          </p>
          <Terme terme={aff.terme} />
        </>
      ) : (
        <>
          <p className="text-[11px] uppercase tracking-wide mb-2" style={META}>
            {aff.termes.length > 1 ? `Dans le glossaire : ${aff.termes.length} sens, selon le contexte` : 'Dans le glossaire'}
          </p>
          <div className="flex flex-col gap-2">
            {aff.termes.map(terme => <Terme key={terme.id} terme={terme} />)}
          </div>
        </>
      )}
    </div>
  )
}
