import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CanvasShell from '@/components/CanvasShell'
import ClasserTrades from '@/components/ClasserTrades'
import { lireTradesAClasser } from '@/lib/trades-a-classer-lecture'
import type { TradeAClasser } from '@/lib/trades-a-classer-pur'

// « Classer mes trades », vue globale (demande de Brice, 01/12/2026) : tous les
// trades non classés du membre, toutes notes confondues, un à la fois avec leur
// capture. La même chose existe dans la lecture d'une note, pour cette note.
export default async function TradesAClasserPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth')

  // La file, lue ici comme GET /api/trades/a-classer et pour le même membre
  // (user.id), lancée sans l'attendre ; l'écran reçoit la promesse au lieu
  // d'appeler l'API au montage (04/12/2026). En échec : null, l'écran affiche
  // le même message qu'un appel raté.
  const premiereLecture = lireTradesAClasser(user.id, null).then(
    trades => JSON.parse(JSON.stringify(trades)) as TradeAClasser[],
    (err: unknown) => {
      console.error('[trades/a-classer page]', err)
      return null
    },
  )

  return (
    <CanvasShell user={{ email: user.email ?? '', name: user.user_metadata?.full_name ?? '' }}>
      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        <div style={{ maxWidth: 680, margin: '0 auto', padding: '0 14px 96px' }}>
          <div className="canvas-float-pill" style={{ padding: '8px 12px', marginBottom: 14 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--node-title)' }}>Classer mes trades</span>
          </div>
          <div className="canvas-float-pill" style={{ overflow: 'hidden' }}>
            <ClasserTrades premiereLecture={premiereLecture} />
          </div>
        </div>
      </div>
    </CanvasShell>
  )
}
