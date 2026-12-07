'use client'

// Annotation des captures, côté navigateur (07/12/2026, lot A) : les calques
// lus une fois par adresse et gardés pour la page, en lots (toutes les
// captures d'un écran en une seule requête), puis l'enregistrement.
import { useEffect, useSyncExternalStore } from 'react'
import { CALQUE_VIDE, adresseCapture, calqueLu, type Calque } from '@/lib/annotation-pur'

const cache = new Map<string, Calque>()
const abonnes = new Map<string, Set<() => void>>()
const enAttente = new Set<string>()
const enCours = new Set<string>()
let minuterie: ReturnType<typeof setTimeout> | null = null
let active: boolean | null = null

function notifier(src: string) {
  abonnes.get(src)?.forEach(f => f())
}

async function vider() {
  minuterie = null
  const lot = [...enAttente].slice(0, 100)
  lot.forEach(s => { enAttente.delete(s); enCours.add(s) })
  if (enAttente.size) minuterie = setTimeout(vider, 0)
  let calques: Record<string, unknown> = {}
  try {
    const r = await fetch('/api/dessins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ srcs: lot }),
    })
    if (r.ok) {
      const d = await r.json()
      active = !!d.active
      calques = d.calques ?? {}
    }
  } catch {
    // Réseau coupé : les captures s'affichent sans calque.
  }
  for (const s of lot) {
    enCours.delete(s)
    cache.set(s, s in calques ? calqueLu(calques[s]) : CALQUE_VIDE)
    notifier(s)
  }
}

function demander(src: string) {
  if (cache.has(src) || enCours.has(src) || enAttente.has(src)) return
  enAttente.add(src)
  if (!minuterie) minuterie = setTimeout(vider, 40)
}

function abonner(src: string, f: () => void) {
  let s = abonnes.get(src)
  if (!s) abonnes.set(src, (s = new Set()))
  s.add(f)
  return () => { s.delete(f) }
}

/** Le calque enregistré pour cette capture : null tant qu'il n'est pas lu, CALQUE_VIDE s'il n'y en a pas. */
export function useCalque(src: string | null | undefined): Calque | null {
  const cle = adresseCapture(src)
  useEffect(() => { if (cle) demander(cle) }, [cle])
  return useSyncExternalStore(
    f => (cle ? abonner(cle, f) : () => {}),
    () => (cle ? cache.get(cle) ?? null : CALQUE_VIDE),
    () => null,
  )
}

/** La table est-elle en base ? null tant qu'aucune lecture n'a répondu. */
export function annotationActive(): boolean | null {
  return active
}

/** L'adresse est-elle annotable (http(s) ou chemin du site) ? */
export function annotable(src: string | null | undefined): boolean {
  return !!adresseCapture(src)
}

export async function enregistrerCalque(src: string, calque: Calque): Promise<{ ok: true } | { ok: false; erreur: string }> {
  const cle = adresseCapture(src)
  if (!cle) return { ok: false, erreur: 'Cette image ne peut pas être annotée.' }
  try {
    const r = await fetch('/api/dessins', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ src: cle, calque }),
    })
    const d = await r.json().catch(() => ({}))
    if (r.status === 401) return { ok: false, erreur: 'Session expirée : reconnecte-toi pour enregistrer le dessin.' }
    if (!r.ok) return { ok: false, erreur: d.error || 'Enregistrement impossible.' }
    cache.set(cle, calqueLu(d.calque))
    notifier(cle)
    return { ok: true }
  } catch {
    return { ok: false, erreur: 'Pas de réseau : le dessin n\'est pas enregistré.' }
  }
}
