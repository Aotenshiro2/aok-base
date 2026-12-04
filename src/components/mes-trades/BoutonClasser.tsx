'use client'

// Entrée de « Classer mes trades » depuis Mes trades (choix de Brice du 04/12) : le nombre de
// trades sans note A/B/C, toutes notes confondues, et un clic mène à /trades/a-classer.
// Rien ne s'affiche quand tout est classé ou que la lecture échoue : la page reste celle d'avant.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ListChecks } from 'lucide-react'
import { libelleClasser } from '@/lib/bouton-classer-pur'
import { FOCUS } from './commun'

export default function BoutonClasser({ essai }: { essai?: number }) {
  const [n, setN] = useState<number | null>(essai ?? null)

  useEffect(() => {
    if (essai !== undefined) return
    let actif = true
    fetch('/api/trades/a-classer')
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (actif && Array.isArray(d?.trades)) setN(d.trades.length) })
      .catch(() => {})
    return () => { actif = false }
  }, [essai])

  const libelle = libelleClasser(n)
  if (!libelle) return null
  return (
    <Link
      href="/trades/a-classer"
      className={`canvas-float-pill inline-flex items-center gap-1.5 justify-self-start px-3 py-1.5 text-xs font-medium ${FOCUS}`}
      style={{ color: 'var(--node-title)', borderRadius: 999 }}
    >
      <ListChecks className="size-3.5" aria-hidden="true" />{libelle}
    </Link>
  )
}
