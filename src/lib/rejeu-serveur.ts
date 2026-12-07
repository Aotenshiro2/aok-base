// Le rejeu d'une position, côté base (07/12/2026, lot 5 ; logique pure dans
// rejeu-pur.ts). Aucune table ni colonne neuve : une Note (source « rejeu »,
// rattachée au trade du Carnet par Note.cours) et ses Message. Un seul rejeu par
// trade : l'ouvrir deux fois rouvre le même. Toutes les écritures sont limitées
// aux notes du membre.
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { capturerAvantEcriture } from '@/lib/note-versions-serveur'
import {
  SOURCE_REJEU, captureDuRejeu, capturesDuTrade, coursDuRejeu, ecriturePhrase, ecritureTexte, etapeLibre, idDeLaPhrase, idDuTexte,
  lireRejeu, ordreEtape, prochaineEtape, titreRejeu, tradeDeLaSeance,
  type BlocTexte, type NoteRejeu, type Rejeu,
} from '@/lib/rejeu-pur'

const CHAMPS = {
  id: true, title: true, cours: true,
  messages: { select: { id: true, type: true, content: true, order: true, extensionMessageId: true }, orderBy: { order: 'asc' as const } },
}

async function noteRejeu(userId: string, id: string): Promise<NoteRejeu | null> {
  return prisma.note.findFirst({ where: { id, userId, source: SOURCE_REJEU, deletedAt: null }, select: CHAMPS })
}

const toucher = (id: string) => prisma.note.update({ where: { id }, data: { lastModifiedAt: new Date() } })

/** Un rejeu du membre, null s'il n'existe pas ou n'est pas à lui. */
export async function lireRejeuMembre(userId: string, id: string): Promise<Rejeu | null> {
  const n = await noteRejeu(userId, id)
  return n ? lireRejeu(n) : null
}

/** Le rejeu déjà ouvert sur ce trade, null sinon. */
async function rejeuDuTrade(userId: string, tradeRef: string): Promise<Rejeu | null> {
  const lignes = await prisma.note.findMany({
    where: { userId, source: SOURCE_REJEU, deletedAt: null },
    select: CHAMPS,
    orderBy: { firstSyncAt: 'asc' },
  })
  return lignes.map(lireRejeu).find(r => r.tradeRef === tradeRef) ?? null
}

/**
 * Ouvre le rejeu d'un trade du Carnet : le même s'il existe, sinon un neuf,
 * titré « Rejeu NQ1! du 06/12/2026 ». null si la séance n'est pas au membre ou
 * ne porte pas ce trade.
 */
export async function ouvrirRejeu(userId: string, seanceId: string, tradeRef: string): Promise<Rejeu | null> {
  const seance = await prisma.note.findFirst({ where: { id: seanceId, userId, deletedAt: null }, select: { id: true, trades: true } })
  const trade = seance ? tradeDeLaSeance(seance.trades, tradeRef) : null
  if (!seance || !trade) return null
  const deja = await rejeuDuTrade(userId, tradeRef)
  if (deja) return deja
  const n = await prisma.note.create({
    data: {
      userId, title: titreRejeu(trade.instrument, trade.jour), source: SOURCE_REJEU,
      cours: coursDuRejeu({ tradeRef, seanceId: seance.id, instrument: trade.instrument, ordre: trade.ordre, jour: trade.jour }) as Prisma.InputJsonValue,
    },
    select: CHAMPS,
  })
  return lireRejeu(n)
}

/** Les captures du trade dans sa séance (le point de départ proposé), dans l'ordre. */
export async function capturesDuCarnet(userId: string, r: Rejeu): Promise<string[]> {
  if (!r.seanceId || !r.tradeRef) return []
  try {
    const lignes = await prisma.message.findMany({
      where: { noteId: r.seanceId, note: { userId }, type: 'image', tradeRef: r.tradeRef },
      select: { type: true, content: true, order: true, tradeRef: true },
    })
    return capturesDuTrade(lignes, r.tradeRef)
  } catch (err) {
    console.error('[capturesDuCarnet]', err)
    return []
  }
}

export async function renommerRejeu(userId: string, id: string, titre: string): Promise<Rejeu | null> {
  await capturerAvantEcriture(userId, id)
  const r = await prisma.note.updateMany({ where: { id, userId, source: SOURCE_REJEU, deletedAt: null }, data: { title: titre, lastModifiedAt: new Date() } })
  return r.count ? lireRejeuMembre(userId, id) : null
}

async function poser(noteId: string, existant: string | null, e: { ordre: number; html: string; idExt: string }) {
  if (!e.html) {
    if (existant) await prisma.message.deleteMany({ where: { id: existant, noteId } })
  } else if (existant) {
    await prisma.message.updateMany({ where: { id: existant, noteId }, data: { content: e.html } })
  } else {
    await prisma.message.create({ data: { noteId, type: 'text', content: e.html, order: e.ordre, extensionMessageId: e.idExt } })
  }
  await toucher(noteId)
}

/** Écrit un bloc de l'en-tête (état d'esprit, mots, qualité, setup). 'refuse' si invalide. */
export async function ecrireTexte(userId: string, id: string, cle: string, valeur: unknown): Promise<Rejeu | 'refuse' | null> {
  const e = ecritureTexte(cle, valeur)
  if (!e) return 'refuse'
  const n = await noteRejeu(userId, id)
  if (!n) return null
  await capturerAvantEcriture(userId, id)
  await poser(id, idDuTexte(lireRejeu(n), cle as BlocTexte), e)
  return lireRejeuMembre(userId, id)
}

/** Écrit la phrase d'une étape. 'refuse' si invalide. */
export async function ecrirePhrase(userId: string, id: string, etape: number, valeur: string): Promise<Rejeu | 'refuse' | null> {
  const e = ecriturePhrase(etape, valeur)
  if (!e) return 'refuse'
  const n = await noteRejeu(userId, id)
  if (!n) return null
  await capturerAvantEcriture(userId, id)
  await poser(id, idDeLaPhrase(lireRejeu(n), etape), e)
  return lireRejeuMembre(userId, id)
}

/** Ajoute une capture (adresse déjà contrôlée) à une étape sans capture, ou en étape neuve (etape null). */
export async function ajouterCapture(userId: string, id: string, etape: number | null, url: string): Promise<Rejeu | 'plein' | null> {
  const n = await noteRejeu(userId, id)
  if (!n) return null
  const r = lireRejeu(n)
  const numero = etape ?? prochaineEtape(r)
  if (numero === null || !etapeLibre(r, numero)) return 'plein'
  await capturerAvantEcriture(userId, id)
  await prisma.message.create({
    data: { noteId: id, type: 'image', content: url, order: ordreEtape(numero, 'capture'), extensionMessageId: `${SOURCE_REJEU}:e${numero}:capture` },
  })
  await toucher(id)
  return lireRejeuMembre(userId, id)
}

/** Part des captures du trade dans le Carnet : une étape par capture, à la suite. Rien si le rejeu a déjà des étapes. */
export async function partirDuCarnet(userId: string, id: string): Promise<Rejeu | null> {
  const n = await noteRejeu(userId, id)
  if (!n) return null
  const r = lireRejeu(n)
  if (r.etapes.length > 0) return r
  const urls = await capturesDuCarnet(userId, r)
  let numero = 1
  const data = []
  for (const url of urls) {
    if (numero > 40) break
    data.push({ noteId: id, type: 'image', content: url, order: ordreEtape(numero, 'capture'), extensionMessageId: `${SOURCE_REJEU}:e${numero}:capture` })
    numero++
  }
  if (data.length) {
    await capturerAvantEcriture(userId, id)
    await prisma.message.createMany({ data })
    await toucher(id)
  }
  return lireRejeuMembre(userId, id)
}

/** Retire la capture d'une étape (la phrase reste ; l'étape vide disparaît). */
export async function retirerCapture(userId: string, id: string, blocId: string): Promise<Rejeu | null> {
  const n = await noteRejeu(userId, id)
  if (!n) return null
  const r = lireRejeu(n)
  if (!captureDuRejeu(r, blocId)) return r
  await capturerAvantEcriture(userId, id)
  await prisma.message.deleteMany({ where: { id: blocId, noteId: id, type: 'image' } })
  await toucher(id)
  return lireRejeuMembre(userId, id)
}
