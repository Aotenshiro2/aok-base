'use client'

/* ─────────────────────────────────────────────────────────────────────────────
   « Repéré dans tes notes » (0.2, lot 3, 28/11/2026).

   La capture IA lit chaque note et en garde les concepts (`Note.concepts[]`).
   Ceux qu'il n'a pas encore en concept lui sont proposés ici : un clic crée le
   concept ET le relie à toutes les notes où la capture l'a vu. C'est la seule
   porte d'entrée pour les membres qui ne taguent jamais (3 membres actifs le
   31/08) : sans tag, ils n'avaient aucune page concept.

   Rien n'est créé sans son clic : l'élève confirme, il ne saisit pas.
   ───────────────────────────────────────────────────────────────────────────── */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Sparkles, Plus } from 'lucide-react'

export type Repere = { nom: string; noteIds: string[] }

export default function ConceptsReperes({ reperes }: { reperes: Repere[] }) {
  const router = useRouter()
  const [enCours, setEnCours] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  if (reperes.length === 0) return null

  async function creer(r: Repere) {
    setEnCours(r.nom)
    setErreur(null)
    try {
      const rep = await fetch('/api/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Pas de catégorie devinée : le classement reste un geste de l'élève ou
        // du script de taxonomie (SPEC §9, lot 0 : « les deviner remplirait de
        // bruit le champ censé en retirer »).
        body: JSON.stringify({ name: r.nom, noteIds: r.noteIds }),
      })
      if (!rep.ok) throw new Error(String(rep.status))
      const tag = await rep.json()
      router.push(`/concepts/${tag.id}`)
    } catch {
      setErreur('Le concept n’a pas pu être créé. Réessaie dans un instant.')
      setEnCours(null)
    }
  }

  return (
    <div className="mb-6 rounded-2xl p-4" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)' }}>
      <div className="flex items-center gap-2 mb-1">
        <Sparkles size={15} style={{ color: 'var(--node-title)' }} />
        <h2 className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>Repéré dans tes notes</h2>
      </div>
      <p className="text-[12px] mb-3" style={{ color: 'var(--node-meta)' }}>
        La capture a vu ces concepts dans tes notes. Un clic en fait un concept, relié aux notes où il apparaît.
      </p>
      <div className="flex flex-wrap gap-2">
        {reperes.map(r => (
          <button
            key={r.nom}
            onClick={() => creer(r)}
            disabled={enCours !== null}
            className="text-[12px] px-3 py-1.5 rounded-full flex items-center gap-1.5 disabled:opacity-60 hover:underline"
            style={{ background: 'var(--canvas-bg)', border: '1px solid var(--node-border)', color: 'var(--node-preview)' }}
            title={`Créer le concept « ${r.nom} » et le relier à ${r.noteIds.length} note${r.noteIds.length > 1 ? 's' : ''}`}
          >
            <Plus size={11} />
            {r.nom}
            <span style={{ color: 'var(--node-meta)' }}>· {r.noteIds.length}</span>
          </button>
        ))}
      </div>
      {erreur && <p className="text-[12px] mt-2" style={{ color: '#ef4444' }}>{erreur}</p>}
    </div>
  )
}
