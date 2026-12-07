import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { capturerAvantEcriture } from '@/lib/note-versions-serveur'
import { getUserId } from '@/lib/api-auth'
import { extractWikilinks } from '@/lib/wikilinks'
import { nettoyerTradesCarnet } from '@/lib/prix-carnet'
import { nettoyerCours } from '@/lib/cours-pur'
import { avecLeconAcademie, coursDepuisSource } from '@/lib/cours-serveur'
import { actionFolderFormation, coursAEcrire, nettoyerFolderFormation, positionsDesBlocs } from '@/lib/cours-libre-pur'
import { ecrirePositions, upsertDepuisCarnet } from '@/lib/cours-libre-serveur'
import { lireRangement, rangementVersCarnet } from '@/lib/journal-du-jour-pur'
import { ecrireRangements, lireRangements } from '@/lib/journal-du-jour-serveur'
import crypto from 'crypto'

export async function GET(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)

  // ?format=sourceUrls — utilisé par l'extension pour vérifier l'état réel de la sync
  // Retourne toutes les notes synquées depuis l'extension (incluant les soft-deleted)
  if (searchParams.get('format') === 'sourceUrls') {
    const notes = await prisma.note.findMany({
      where: { userId, OR: [{ sourceUrl: { not: null } }, { extensionNoteId: { not: null } }] },
      select: { sourceUrl: true, extensionNoteId: true, deletedAt: true },
    })
    return NextResponse.json(notes)
  }

  // Les études de prix (source 'etude-prix') et les devoirs (source 'devoir',
  // lot 4 du 07/12/2026) et les séries de backtest (source 'backtest', lot 2), les rejeux de position (source 'rejeu', lot 5)
  // et les notes d'épisodes importées de Notion (source 'import-notion', lot 7)
  // vivent dans le Journal seulement :
  // le Carnet ne les récupère pas, sinon il pourrait les renvoyer et réécrire
  // l'ordre ou les identifiants des blocs qui rangent l'étude.
  const pourCarnet = !!req.headers.get('x-extension-source')
  const notes = await prisma.note.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(pourCarnet ? { OR: [{ source: null }, { source: { notIn: ['etude-prix', 'devoir', 'backtest', 'rejeu', 'import-notion'] } }] } : {}),
    },
    orderBy: { lastModifiedAt: 'desc' },
    select: {
      id: true,
      title: true,
      content: true,
      contentHash: true,
      source: true,
      sourceUrl: true,
      favicon: true,
      lastSyncAt: true,
      createdAt: true,
      firstSyncAt: true,
      lastModifiedAt: true,
      userId: true,
      extensionNoteId: true, // résolution des drops extension → canvas (pont capture → étude)
      concepts: true,
      trades: true,
      warmups: true,
      dols: true,
      folderId: true,
      cours: true,
      tags: { select: { tag: { select: { name: true } } } },
    },
  })

  // Aplatir les tags de note en simple liste de noms (consommé par le pull extension)
  const aplaties = notes.map(n => ({ ...n, tags: n.tags.map(t => t.tag.name) }))

  // Restauration du Carnet (04/12/2026) : le pull de l'extension (en-tête
  // X-Extension-Source) ou ?messages=1 reçoit aussi les blocs de chaque note,
  // avec leurs tags et leur rangement (captureUT, uniteTemps, etapeRoutine,
  // metadata.ligneUT et .alt), sous la forme que le Carnet envoie et que son
  // messageRestaure relit. Avant, aucun bloc ne revenait : une note restaurée
  // perdait ses blocs et son rangement par UT. Les autres appels (page, canvas)
  // gardent la réponse d'avant, sans blocs.
  const avecMessages = searchParams.get('messages') === '1' || !!req.headers.get('x-extension-source')
  if (!avecMessages) return NextResponse.json(aplaties)
  const ids = notes.map(n => n.id)
  const [blocs, { parMessage }] = await Promise.all([
    ids.length > 0
      ? prisma.message.findMany({
          where: { noteId: { in: ids } },
          orderBy: { order: 'asc' },
          select: {
            id: true, noteId: true, content: true, order: true, type: true, extensionMessageId: true, tradeRef: true,
            tags: { select: { tag: { select: { name: true } } } },
          },
        })
      : Promise.resolve([]),
    lireRangements(ids),
  ])
  const positions = await lirePositions(ids)
  const parNote = new Map<string, Record<string, unknown>[]>()
  for (const m of blocs) {
    const liste = parNote.get(m.noteId) ?? []
    liste.push({
      id: m.id, content: m.content, order: m.order, type: m.type,
      extensionMessageId: m.extensionMessageId, tradeRef: m.tradeRef,
      tags: m.tags.map(t => t.tag.name),
      ...rangementVersCarnet(parMessage.get(m.id) ?? null),
      ...(positions.has(m.id) ? { positionSec: positions.get(m.id) } : {}),
    })
    parNote.set(m.noteId, liste)
  }
  return NextResponse.json(aplaties.map(n => ({ ...n, messages: parNote.get(n.id) ?? [] })))
}

// Instant de la video par bloc (Message."positionSec", lot 1 du 06/12/2026),
// rendu au pull du Carnet pour qu'une note restauree retrouve ses instants.
// SQL brut : la colonne n'est pas au modele Prisma. Colonne absente = rien.
async function lirePositions(noteIds: string[]): Promise<Map<string, number>> {
  const parMessage = new Map<string, number>()
  if (noteIds.length === 0) return parMessage
  try {
    const rows = await prisma.$queryRaw<{ id: string; positionSec: number }[]>`
      select id, "positionSec" from public."Message"
      where "noteId" = any(${noteIds}::text[]) and "positionSec" is not null`
    for (const r of rows) {
      const n = Number(r.positionSec)
      if (Number.isInteger(n) && n >= 0) parMessage.set(r.id, n)
    }
  } catch (err) {
    if (!String(err).includes('positionSec')) console.error('[notes] lecture des positionSec', err)
  }
  return parMessage
}

function detectType(content: string): string {
  if (content.includes('<img')) return 'image'
  if (content.startsWith('<pre') || content.startsWith('<code')) return 'code'
  if (content.startsWith('<blockquote')) return 'quote'
  return 'text'
}

async function createMessagesFromHtml(noteId: string, html: string) {
  const blocks: { content: string; type: string }[] = []
  const blockRegex = /(<(?:p|h[1-6]|blockquote|pre|ul|ol)[^>]*>[\s\S]*?<\/(?:p|h[1-6]|blockquote|pre|ul|ol)>|<img[^>]*\/?>)/gi
  let match
  while ((match = blockRegex.exec(html)) !== null) {
    const content = match[1].trim()
    if (content) blocks.push({ content, type: detectType(content) })
  }
  if (blocks.length === 0) blocks.push({ content: html, type: 'text' })

  await prisma.message.createMany({
    data: blocks.map((b, i) => ({ noteId, content: b.content, order: i, type: b.type })),
  })
}

export async function POST(req: NextRequest) {
  try {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { title, content, sourceUrl, favicon, source, lastSyncAt, messages, createdAt, extensionVersion, extensionNoteId, tags, concepts, trades, warmups, dols, folderId, folderName, folderParentId, folderParentName } = body

  // Dossier extension : upsert du nom pour que le pull puisse tout restaurer.
  // Sous-dossiers (1 niveau max) : le payload peut porter folderParentId +
  // folderParentName — le parent est upserté d'abord (il peut n'avoir aucune
  // note à lui). parentId n'est touché QUE si le champ est présent dans le
  // payload : une vieille extension (≤1.6.11) qui ne l'envoie pas ne doit pas
  // effacer une hiérarchie posée par une version récente.
  if (typeof folderId === 'string' && folderId && typeof folderName === 'string' && folderName.trim()) {
    const hasParentField = folderParentId !== undefined
    let parentId: string | null = null
    if (typeof folderParentId === 'string' && folderParentId && folderParentId !== folderId) {
      const parentName = typeof folderParentName === 'string' && folderParentName.trim() ? folderParentName.trim() : null
      const parent = await prisma.folder.upsert({
        where: { id: folderParentId },
        create: { id: folderParentId, userId, name: parentName ?? 'Dossier' },
        update: { ...(parentName ? { name: parentName } : {}) },
      })
      // Borne de profondeur : jamais d'enfant sous un dossier qui a lui-même un parent
      if (!parent.parentId) parentId = folderParentId
    }
    await prisma.folder.upsert({
      where: { id: folderId },
      create: { id: folderId, userId, name: folderName.trim(), parentId },
      update: { name: folderName.trim(), ...(hasParentField ? { parentId } : {}) },
    })
  }

  // Cours libre (lot 1, 06/12/2026) : un dossier du Carnet marqué « formation »
  // (folderFormation sans moduleSlug) devient une formation libre du membre,
  // upsert sur (userId, folderId). Avec moduleSlug : rien (la note reste sous
  // la formation de l'Académie). Absent ou invalide : ignoré, jamais de 400.
  const folderFormation = nettoyerFolderFormation(body.folderFormation)
  if (folderFormation && actionFolderFormation(folderFormation) === 'upsert') {
    await upsertDepuisCarnet(userId, folderFormation)
  }

  const cleanConcepts: string[] | null = Array.isArray(concepts)
    ? concepts.filter((c: unknown): c is string => typeof c === 'string' && c.trim().length > 0)
    : null

  // Segments de trade : les objets seulement, tels quels ; `prix` (entrée, sortie,
  // taille, stop, TP, partiels) et `instrument` du Carnet gardés et bornés (05/11/2026).
  const cleanTrades = nettoyerTradesCarnet(trades)

  // Warmups de séance (multi-séances) — JSON, source de vérité extension, comme trades
  const cleanWarmups = Array.isArray(warmups) ? warmups.filter((w: unknown) => w != null && typeof w === 'object') : null

  // Niveaux DOL (Draw on Liquidity) — JSON, source de vérité extension, comme trades
  const cleanDols = Array.isArray(dols) ? dols.filter((d: unknown) => d != null && typeof d === 'object') : null

  // Cours de la note (Carnet >= 1.12.0) : posé à la première capture, jamais
  // réécrit ensuite, sauf un cours choisi à la main (cours.manuel, 06/12/2026)
  // qui remplace le cours stocké. Leçon de l'Académie : leconId rapproché par les slugs.
  // Repli : sans cours envoyé, une page de leçon de l'Académie (deux portes) suffit.
  const cleanCours = (await avecLeconAcademie(nettoyerCours(body.cours))) ?? (await coursDepuisSource(sourceUrl))

  const contentHash = content ? crypto.createHash('sha256').update(content).digest('hex') : null

  let note
  // Upsert logic:
  // 1. If extensionNoteId provided → look by ID first (exact match for this extension note)
  // 2. Fallback URL → only match legacy notes (extensionNoteId IS NULL):
  //    - If extensionNoteId provided: claim a legacy entry for this URL (migration), or skip if none
  //    - If no extensionNoteId: match any note by URL (manual journal notes)
  const existingByNoteId = extensionNoteId
    ? await prisma.note.findFirst({ where: { userId, extensionNoteId } })
    : null
  const existing = existingByNoteId ?? (
    sourceUrl
      ? await prisma.note.findFirst({
          where: {
            userId,
            sourceUrl,
            // When extensionNoteId is provided, only match legacy notes (no extensionNoteId yet)
            // This allows N notes per URL once all legacy entries have been claimed
            ...(extensionNoteId ? { extensionNoteId: null } : {}),
          },
        })
      : null
  )

  // Versions (07/12/2026) : la version du jour, puis l'historique, AVANT l'écriture. Ne lève jamais.
  if (existing) await capturerAvantEcriture(userId, existing.id)

  if (existing) {
    note = await prisma.note.update({
      where: { id: existing.id },
      data: {
        title: title ?? existing.title,
        content: content ?? existing.content,
        contentHash,
        favicon: favicon ?? existing.favicon,
        lastSyncAt: lastSyncAt ? new Date(lastSyncAt) : new Date(),
        extensionVersion: extensionVersion ?? existing.extensionVersion,
        // Backfill createdAt si absent (notes synquées avant que ce champ existait)
        createdAt: createdAt ? new Date(createdAt) : existing.createdAt,
        // Backfill extensionNoteId if it was missing (legacy notes synced before this change)
        ...(extensionNoteId && !existing.extensionNoteId ? { extensionNoteId } : {}),
        ...(cleanConcepts !== null ? { concepts: cleanConcepts } : {}),
        ...(cleanTrades !== null ? { trades: cleanTrades } : {}),
        ...(cleanWarmups !== null ? { warmups: cleanWarmups } : {}),
        ...(cleanDols !== null ? { dols: cleanDols } : {}),
        ...(folderId !== undefined ? { folderId: folderId ?? null } : {}),
        ...(cleanCours && coursAEcrire(existing.cours, cleanCours) ? { cours: cleanCours } : {}),
        lastModifiedAt: new Date(),
      },
    })
  } else if (sourceUrl || extensionNoteId) {
    note = await prisma.note.create({
      data: {
        title: title ?? 'Nouvelle note',
        content: content ?? '',
        contentHash,
        userId,
        source: source ?? 'extension',
        sourceUrl: sourceUrl ?? null,
        favicon,
        lastSyncAt: lastSyncAt ? new Date(lastSyncAt) : new Date(),
        createdAt: createdAt ? new Date(createdAt) : null,
        extensionVersion: extensionVersion ?? null,
        extensionNoteId: extensionNoteId ?? null,
        concepts: cleanConcepts ?? [],
        ...(cleanTrades !== null ? { trades: cleanTrades } : {}),
        ...(cleanWarmups !== null ? { warmups: cleanWarmups } : {}),
        ...(cleanDols !== null ? { dols: cleanDols } : {}),
        ...(cleanCours ? { cours: cleanCours } : {}),
        folderId: folderId ?? null,
      },
    })
  } else {
    note = await prisma.note.create({
      data: {
        title: title ?? 'Nouvelle note',
        content: content ?? '',
        contentHash,
        userId,
        source: source ?? 'manual',
        favicon,
        lastSyncAt: lastSyncAt ? new Date(lastSyncAt) : null,
      },
    })
  }

  // Tags au niveau note (NoteTag) — même taxonomie Tag que les messages.
  // Sync extension = source de vérité : on remplace l'état complet (un tag retiré
  // dans l'extension disparaît aussi du journal).
  // 28/11 : seulement les liens posés PAR l'extension. Ceux confirmés dans le
  // journal (origine 'journal', lot 3 du 0.2) ne sont pas à elle, ils restent.
  if (source === 'extension' && Array.isArray(tags)) {
    const cleanTags = tags.filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0)
    await prisma.noteTag.deleteMany({ where: { noteId: note.id, origine: 'extension' } })
    for (const tagName of cleanTags) {
      const tag = await prisma.tag.upsert({
        where: { name_userId: { name: tagName, userId } },
        create: { name: tagName, userId },
        update: {},
      })
      // createMany+skipDuplicates : la resync d'une note déjà taguée ne doit pas
      // jeter P2002 (erreur vue en prod le 19/07)
      await prisma.noteTag.createMany({ data: [{ noteId: note.id, tagId: tag.id }], skipDuplicates: true })
    }
  }

  // Handle messages
  if (Array.isArray(messages) && messages.length > 0) {
    if (source === 'extension') {
      // Extension → remplace toujours tous les messages pour capturer les images
      // Filtrer les éléments null/undefined qui causent des erreurs de validation Prisma
      // Normalisation contrat 0.1.2 : les blocs texte qui ne sont QUE de la
      // métadonnée de capture (« 📅 … • … », sans image) deviennent type 'meta'
      // — sinon une resync d'anciennes notes (< v1.6.7) réécraserait la
      // migration migrate-legacy-meta-0.1.2 en les repassant en 'text'.
      const stripHtmlText = (html: string) =>
        html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
      const normalizeType = (content: string, type: string) => {
        if (type !== 'text' || content.includes('<img')) return { content, type }
        const t = stripHtmlText(content)
        if (/^📅 .+ • /.test(t) && t.length < 300) return { content: t, type: 'meta' }
        return { content, type }
      }
      const validMessages = (messages as unknown[])
        .filter((msg) => msg != null)
        // Blocs texte vides : jamais en base (ceinture serveur du filtre sync)
        .filter((msg) => {
          const c = typeof msg === 'string' ? msg : ((msg as { content?: string }).content ?? '')
          const ty = typeof msg === 'string' ? 'text' : ((msg as { type?: string }).type ?? detectType(c))
          return ty !== 'text' || stripHtmlText(c).length > 0
        })
        .map((msg: { content?: string; type?: string; id?: string; tradeRef?: string }, i: number) => {
          const rawContent = typeof msg === 'string' ? msg : (msg.content ?? '')
          const rawType = (msg as { type?: string }).type ?? detectType(rawContent)
          const { content, type } = normalizeType(rawContent, rawType)
          return {
            noteId: note.id,
            content,
            order: i,
            type,
            // ID stable côté extension — les annotations de messages s'y réfèrent (messageRef)
            extensionMessageId: typeof msg === 'string' ? null : (msg.id ?? null),
            tradeRef: typeof msg === 'string' ? null : (msg.tradeRef ?? null),
          }
        })
      // Upsert par extensionMessageId pour PRÉSERVER Message.id d'une sync à l'autre.
      // ⚠️ Avant : deleteMany + createMany régénérait tous les id → les nœuds du canvas
      // d'étude (CanvasNode.messageId → Message.id) devenaient orphelins à CHAQUE sync,
      // détruisant la réorganisation de l'élève. On met désormais à jour en place.
      const existingMsgs = await prisma.message.findMany({
        where: { noteId: note.id },
        select: { id: true, extensionMessageId: true },
      })
      const idByExt = new Map(
        existingMsgs
          .filter((m) => m.extensionMessageId)
          .map((m) => [m.extensionMessageId as string, m.id])
      )
      const ops: Prisma.PrismaPromise<unknown>[] = []
      const keptIds = new Set<string>()
      for (const m of validMessages) {
        const existingId = m.extensionMessageId ? idByExt.get(m.extensionMessageId) : undefined
        if (existingId) {
          keptIds.add(existingId)
          ops.push(prisma.message.update({
            where: { id: existingId },
            data: { content: m.content, order: m.order, type: m.type, tradeRef: m.tradeRef },
          }))
        } else {
          ops.push(prisma.message.create({ data: m }))
        }
      }
      // Messages disparus de l'extension : on les retire. ⚠️ MAIS les blocs SANS
      // extensionMessageId sont des ajouts faits DEPUIS le journal (capture bar
      // de l'accueil — doctrine : édition bidirectionnelle de la note d'origine) :
      // on les PRÉSERVE. (Avant, chaque resync les effaçait en silence.)
      const toDelete = existingMsgs
        .filter((m) => m.extensionMessageId && !keptIds.has(m.id))
        .map((m) => m.id)
      if (toDelete.length > 0) {
        ops.unshift(prisma.message.deleteMany({ where: { id: { in: toDelete } } }))
      }
      // Transaction batch (compatible PgBouncer transaction mode)
      await prisma.$transaction(ops)

      // Rangement des blocs (04-05/12/2026) : ce que Message n'a pas en colonne
      // (captureUT, uniteTemps, etapeRoutine, actionPosition, auto, metadata
      // entier et borné) va dans Message."rangement" (SQL brut, colonne absente =
      // rien d'écrit, la sync passe), pour le journal du jour et la restauration.
      // Les tags du bloc vont dans MessageTag, plus bas.
      await ecrireRangements(note.id, (messages as unknown[])
        .filter((msg): msg is { id: string } => !!msg && typeof msg === 'object' && typeof (msg as { id?: unknown }).id === 'string')
        .map(msg => ({ ext: msg.id, r: lireRangement(msg) })))

      // Instant de la vidéo de chaque bloc (cours libres, 06/12/2026) :
      // Message."positionSec", SQL brut, colonne absente = rien d'écrit.
      await ecrirePositions(note.id, positionsDesBlocs(messages))

      // 0.1.4 — [[concept]] tapés dans l'extension : liés à la sync (mêmes
      // règles que la capture bar — concepts existants uniquement)
      const wikiMsgs = await prisma.message.findMany({
        where: { noteId: note.id, type: 'text', content: { contains: '[[' } },
        select: { id: true, content: true },
      })
      if (wikiMsgs.length > 0) {
        const allNames = new Set<string>()
        const namesByMsg = wikiMsgs.map(m => {
          const names = extractWikilinks(m.content)
          names.forEach(n => allNames.add(n))
          return { id: m.id, names }
        })
        if (allNames.size > 0) {
          const wikiTags = await prisma.tag.findMany({
            where: { userId, name: { in: [...allNames] } },
            select: { id: true, name: true },
          })
          const tagByName = new Map(wikiTags.map(t => [t.name, t.id]))
          const links = namesByMsg.flatMap(m =>
            m.names.filter(n => tagByName.has(n)).map(n => ({ messageId: m.id, tagId: tagByName.get(n)! }))
          )
          if (links.length > 0) {
            await prisma.messageTag.createMany({ data: links, skipDuplicates: true })
          }
        }
      }

      // Process message-level tags (MessageTag upsert)
      const messagesWithTags = (messages as Array<{ tags?: string[]; content?: string }>)
        .filter(m => m != null && Array.isArray(m.tags) && m.tags.length > 0)
      if (messagesWithTags.length > 0) {
        const createdMessages = await prisma.message.findMany({
          where: { noteId: note.id },
          orderBy: { order: 'asc' },
          select: { id: true, order: true, extensionMessageId: true },
        })
        // 05/12/2026 : le bloc se retrouve par son extensionMessageId. L'ordre en
        // base est celui des blocs GARDÉS (null et textes vides retirés) : chercher
        // par l'index du corps décalait les tags vers le bloc suivant.
        const parExt = new Map(createdMessages.filter(m => m.extensionMessageId).map(m => [m.extensionMessageId as string, m]))
        for (let i = 0; i < messages.length; i++) {
          const msgPayload = messages[i] as { tags?: string[]; id?: unknown } | null
          if (!msgPayload || !Array.isArray(msgPayload.tags) || msgPayload.tags.length === 0) continue
          const dbMessage = typeof msgPayload.id === 'string' ? parExt.get(msgPayload.id) : createdMessages.find(m => m.order === i)
          if (!dbMessage) continue
          for (const tagName of msgPayload.tags) {
            if (!tagName || typeof tagName !== 'string') continue
            const tag = await prisma.tag.upsert({
              where: { name_userId: { name: tagName, userId } },
              create: { name: tagName, userId },
              update: {},
            })
            await prisma.messageTag.upsert({
              where: { messageId_tagId: { messageId: dbMessage.id, tagId: tag.id } },
              create: { messageId: dbMessage.id, tagId: tag.id },
              update: {},
            })
          }
        }
      }
    } else {
      // Manual (journal) → conserver la logique incrémentale existante
      const existingMessages = await prisma.message.findMany({
        where: { noteId: note.id },
        select: { order: true },
      })
      const existingOrders = new Set(existingMessages.map((m) => m.order))
      const newMsgs = messages
        .filter((_: unknown, i: number) => !existingOrders.has(i))
        .map((msg: { content?: string; type?: string }, i: number) => ({
          noteId: note.id,
          content: typeof msg === 'string' ? msg : (msg.content ?? ''),
          order: i,
          type: (msg as { type?: string }).type ?? detectType(typeof msg === 'string' ? msg : (msg.content ?? '')),
        }))
      if (newMsgs.length > 0) {
        await prisma.message.createMany({ data: newMsgs })
      }
    }
  } else {
    const existingCount = await prisma.message.count({ where: { noteId: note.id } })
    if (existingCount === 0 && content) {
      await createMessagesFromHtml(note.id, content)
    }
  }

  return NextResponse.json(note, { status: 201 })
  } catch (err) {
    console.error('[API /notes POST]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(req: NextRequest) {
  const userId = await getUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await prisma.note.deleteMany({ where: { userId } })
  return NextResponse.json({ deleted: true })
}
