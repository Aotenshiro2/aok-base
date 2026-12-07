'use client'

// L'entrée du rejeu d'une position (07/12/2026, lot 5) : greffée sur le bloc
// « Capture » du détail d'un trade (Mes trades). Un clic ouvre le rejeu du
// trade, le même s'il existe déjà, sinon un neuf (POST /api/journal/rejeu).

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'
import { lienRejeu } from '@/lib/rejeu-pur'
import { FOCUS } from '@/components/mes-trades/commun'

export default function BoutonRejeu({ seanceId, tradeRef }: { seanceId: string; tradeRef: string }) {
  const router = useRouter()
  const [etat, setEtat] = useState<'' | 'ouverture' | 'erreur'>('')

  const ouvrir = async () => {
    setEtat('ouverture')
    try {
      const r = await fetch('/api/journal/rejeu', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seanceId, tradeRef }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || typeof j?.rejeu?.id !== 'string') throw new Error(`HTTP ${r.status}`)
      router.push(lienRejeu(j.rejeu.id))
    } catch {
      setEtat('erreur')
    }
  }

  return (
    <div className="grid gap-1">
      <button type="button" onClick={ouvrir} disabled={etat === 'ouverture'}
        className={`inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full px-3 py-[6px] text-[12.5px] font-semibold disabled:cursor-wait ${FOCUS}`}
        style={{ background: 'var(--node-bg)', color: 'var(--node-title)', border: '1px solid var(--node-border)' }}>
        <Play className="size-3.5" aria-hidden="true" />
        {etat === 'ouverture' ? 'Ouverture…' : 'Rejouer la position'}
      </button>
      {etat === 'erreur' && <p className="text-[11.5px]" style={{ color: 'var(--trade-rouge)' }}>Le rejeu ne s&apos;ouvre pas : réessaie.</p>}
    </div>
  )
}
