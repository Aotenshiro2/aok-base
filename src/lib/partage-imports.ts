// Pilotage : imports non reconnus confies a l'equipe, et file d'attente des
// fichiers (04/12/2026, go de Brice). Le serveur : l'accord sur un document du
// coffre (PartageImport), le reglage « toujours confier », la carte Cockpit
// (cle pilotage.import_confie, des le premier fichier, sans seuil),
// l'ouverture par l'equipe (lien signe d'une heure, chaque ouverture tracee),
// la passe de nuit (/api/cron/pilotage-documents). Regles pures :
// partage-imports-pur.ts. Migration : 20261204200000_pilotage_partage_imports.sql.
//
// Tout est borne au userId du jeton cote membre ; cote equipe, seulement tant
// que l'accord tient (pas resolu, pas echu). Jamais le contenu d'un fichier
// dans un log ni sur une carte.

import { Prisma } from '@prisma/client'
import { Resend } from 'resend'
import { prisma } from '@/lib/db'
import { finaliserLecture, natureDuDocument, preparerLecture, type ComptePilotage, type Lecture } from '@/lib/documents-pilotage'
import { documentSuspect } from '@/lib/documents-pilotage-ia'
import { extraireTextePdf, lienSigneDuCoffre, lireParIA, originalDocument, type DocumentGarde } from '@/lib/documents-serveur'
import { texteDuClasseur } from '@/lib/classeur-xlsx'
import { quotaDuMembre } from '@/lib/pilotage-niveau'
import { depotsServeur } from '@/lib/besoins/serveur'
import { carteDuSignal, enregistrerSignal, personneCompte } from '@/lib/besoins/signaux'
import { besoinDuSignal, contexteServeur } from '@/lib/besoins/signaux-pur'
import { analyseDemande, erreurCourte } from '@/lib/besoins/pur'
import {
  DUREE_LIEN_EQUIPE_S, empreinteDemandePartage, estNonReconnu, extensionDuNom, finDePartage, mailFichierLu, texteDemandePartage,
  type Attente, type CorpsPartage, type Nature,
} from '@/lib/partage-imports-pur'

const CLE_CARTE = 'pilotage.import_confie' as const
const SUPPORT_MAIL = 'support@aoknowledge.com'

// ── Lire un original (meme lecteur que POST /documents/lire) ─────────────────

type EtatQuota = Awaited<ReturnType<typeof quotaDuMembre>>

export type IssueLecture =
  | { lecture: Lecture; ia: boolean }
  | { epuise: true }
  | { erreur: string; indisponible: boolean }

/** Sans IA d'abord ; l'IA seulement si `etat` est donne et que le compteur le permet. */
export async function lireOriginal(
  userId: string, o: { nom: string; type: string; octets: Uint8Array }, etat: EtatQuota | null,
): Promise<IssueLecture> {
  const nature = natureDuDocument(o.nom, o.type, o.octets)
  const textePdf = nature.famille === 'pdf' ? await extraireTextePdf(o.octets) : null
  const classeur = nature.famille === 'classeur' ? texteDuClasseur(o.octets) : null
  const prep = preparerLecture({ nom: o.nom, nature, octets: o.octets, textePdf, classeur })
  if ('lecture' in prep) return { lecture: prep.lecture, ia: false }
  if (!etat || !etat.autorise) return { epuise: true }
  const lu = await lireParIA(userId, prep, o.nom, Buffer.from(o.octets).toString('base64'), etat.palier)
  if ('erreur' in lu) return { erreur: lu.erreur, indisponible: !!lu.indisponible }
  let lecture = lu.lecture
  if (prep.ia === 'texte' && documentSuspect(prep.texte)) {
    lecture = {
      ...lecture,
      confiance: Math.min(lecture.confiance, 0.5),
      remarque: `[sécurité] Ce document contient du texte caché ou une consigne adressée à une IA : vérifie chaque fait avant de l'enregistrer. ${lecture.remarque}`.trim(),
    }
  }
  return { lecture, ia: true }
}

const jourOuNul = (d: string | null | undefined) => (d ? new Date(`${d}T00:00:00.000Z`) : null)

/** Pose la lecture de la nuit sur le document (file = 'lu'). */
async function poserLectureNuit(id: string, lecture: Lecture, o: { resolu: boolean }): Promise<boolean> {
  const fin = finaliserLecture(lecture, [])
  const data: Prisma.DocumentPilotageUpdateManyMutationInput = {
    file: 'lu',
    lectureNuit: lecture as unknown as Prisma.InputJsonValue,
    lectureType: lecture.type,
    periodeDebut: jourOuNul(fin.lecture.periode?.debut),
    periodeFin: jourOuNul(fin.lecture.periode?.fin),
  }
  if (o.resolu) {
    const r = await prisma.documentPilotage.updateMany({ where: { id, resolu: false }, data: { ...data, resolu: true, resoluLe: new Date() } })
    return r.count > 0
  }
  const r = await prisma.documentPilotage.updateMany({ where: { id, file: 'attente' }, data })
  return r.count > 0
}

// ── Relire (POST /documents/:id/relire) ──────────────────────────────────────

/**
 * Un document lu la nuit (file = 'lu') : sa lecture, rapprochee des comptes
 * envoyes, puis file = null et resolu = false. `null` : pas lu la nuit, la
 * route garde son chemin habituel. `attente` : encore en file.
 */
export async function lectureDeNuit(userId: string, id: string, comptes: ComptePilotage[]): Promise<
  null | { attente: true; document: DocumentGarde } | { lecture: Lecture; empreintes: string[]; document: DocumentGarde }
> {
  const d = await prisma.documentPilotage.findFirst({
    where: { id, userId }, select: { file: true, lectureNuit: true, nom: true, taille: true, type: true },
  })
  if (!d) return null
  const document = { id, nom: d.nom, taille: d.taille, type: d.type }
  if (d.file === 'attente') return { attente: true, document }
  if (d.file !== 'lu' || !d.lectureNuit || typeof d.lectureNuit !== 'object') return null
  const fin = finaliserLecture(d.lectureNuit as unknown as Lecture, comptes)
  await prisma.documentPilotage.updateMany({ where: { id, userId }, data: { file: null, resolu: false } })
  return { ...fin, document }
}

// ── L'accord ─────────────────────────────────────────────────────────────────

/** Pose (ou renouvelle) l'accord sur un document du membre. null : pas son document. */
export async function poserPartage(
  userId: string, documentId: string, c: CorpsPartage, o: { auto: boolean } = { auto: false },
): Promise<{ jusquAu: string; nom: string } | null> {
  const jusquAu = finDePartage(new Date())
  const l = await prisma.$queryRaw<{ jusquAu: Date; nom: string }[]>`
    insert into "PartageImport" ("documentId", "userId", "nature", "attente", "precision", "auto", "accordLe", "jusquAu", "resoluLe")
    select d."id", d."userId", ${c.nature}, ${c.attente}::text[], ${c.precision}, ${o.auto}, now(), ${jusquAu}, null
    from "DocumentPilotage" d where d."id" = ${documentId} and d."userId" = ${userId}
    on conflict ("documentId") do update set
      "nature" = excluded."nature", "attente" = excluded."attente", "precision" = excluded."precision", "auto" = excluded."auto",
      "accordLe" = now(), "jusquAu" = excluded."jusquAu", "resoluLe" = null
    returning "jusquAu", (select d2."nom" from "DocumentPilotage" d2 where d2."id" = "PartageImport"."documentId") as nom`
  if (!l[0]) return null
  await prevenirEquipe({ documentId, userId, nom: l[0].nom, ...c, auto: o.auto })
  return { jusquAu: new Date(l[0].jusquAu).toISOString(), nom: l[0].nom }
}

/** Retire l'accord. false : pas son document (ou pas d'accord). */
export async function retirerPartage(userId: string, documentId: string): Promise<boolean> {
  const n = await prisma.$executeRaw`
    delete from "PartageImport" where "documentId" = ${documentId} and "userId" = ${userId}`
  return n > 0
}

export async function lireReglage(userId: string): Promise<boolean> {
  const l = await prisma.$queryRaw<{ toujours: boolean }[]>`
    select "toujours" from "PartageImportReglage" where "userId" = ${userId}`
  return l[0]?.toujours === true
}

export async function poserReglage(userId: string, toujours: boolean): Promise<boolean> {
  await prisma.$executeRaw`
    insert into "PartageImportReglage" ("userId", "toujours", "majLe") values (${userId}, ${toujours}, now())
    on conflict ("userId") do update set "toujours" = excluded."toujours", "majLe" = now()`
  return toujours
}

/**
 * La carte « Imports non reconnus confies » (Cockpit > Besoins), des le premier
 * fichier, sans seuil : creee si besoin, remise a trier si elle etait livree
 * ou refusee, une demande par document (nom, extension, reponses). Ne jette pas.
 */
export async function prevenirEquipe(o: {
  documentId: string; userId: string; nom: string; nature: Nature | null; attente: readonly Attente[]; precision: string | null; auto: boolean
}): Promise<void> {
  try {
    const depots = depotsServeur()
    const carte = await carteDuSignal(CLE_CARTE, depots)
    const empreinte = empreinteDemandePartage(o.documentId)
    const deja = await prisma.$queryRaw<{ ok: number }[]>`
      select 1 as ok from public.besoin_demande where besoin_id = ${carte.id}::uuid and empreinte = ${empreinte} limit 1`
    if (deja.length === 0) {
      const texte = texteDemandePartage(o)
      const analyse = analyseDemande(texte)
      await depots.insererDemande({
        besoinId: carte.id, canal: 'bouton', app: 'pilotage', filId: null, membreRef: o.userId, membreId: null,
        texte, empreinte, empreintesMessages: [empreinte], resume: besoinDuSignal(CLE_CARTE).resume, detectePar: 'bouton',
        suspect: analyse.suspect, suspectRaison: analyse.raison, texteVisible: analyse.visible,
      })
    }
    await depots.rouvrirCarte(carte.id)
  } catch (err) {
    console.warn(`[pilotage/partage] carte non alimentee : ${erreurCourte(err)}`)
  }
}

// ── L'equipe (Cockpit) ───────────────────────────────────────────────────────

const ACCORD_ACTIF = Prisma.sql`p."resoluLe" is null and p."jusquAu" > now()`

/** Les fichiers confies dont l'accord tient, les plus recents d'abord. */
export async function listerPartagesEquipe() {
  const l = await prisma.$queryRaw<{
    id: string; nom: string; type: string; taille: number; nature: string | null; attente: string[]; precision: string | null
    auto: boolean; accordLe: Date; jusquAu: Date; deposeLe: Date; ouvertures: number; derniereOuverture: Date | null
  }[]>`
    select p."documentId" as id, d."nom", d."type", d."taille", p."nature", p."attente", p."precision", p."auto",
      p."accordLe", p."jusquAu", d."createdAt" as "deposeLe",
      (select count(*)::int from "PartageImportOuverture" o where o."documentId" = p."documentId") as ouvertures,
      (select max(o."ouvertLe") from "PartageImportOuverture" o where o."documentId" = p."documentId") as "derniereOuverture"
    from "PartageImport" p join "DocumentPilotage" d on d."id" = p."documentId"
    where ${ACCORD_ACTIF}
    order by p."accordLe" desc
    limit 500`
  return l.map(r => ({
    id: r.id, nom: r.nom, extension: extensionDuNom(r.nom), type: r.type, taille: r.taille,
    nature: r.nature, attente: r.attente, precision: r.precision, auto: r.auto,
    accordLe: new Date(r.accordLe).toISOString(), jusquAu: new Date(r.jusquAu).toISOString(), deposeLe: new Date(r.deposeLe).toISOString(),
    ouvertures: r.ouvertures, derniereOuverture: r.derniereOuverture ? new Date(r.derniereOuverture).toISOString() : null,
  }))
}

/**
 * L'equipe ouvre un fichier confie : l'ouverture est tracee (qui, quand) PUIS
 * un lien signe d'une heure est rendu. `absent` : pas d'accord actif.
 */
export async function ouvrirPourEquipe(documentId: string, par: string): Promise<{ url: string; expireDans: number } | { absent: true } | { erreur: string }> {
  const l = await prisma.$queryRaw<{ chemin: string; nom: string }[]>`
    select d."chemin", d."nom" from "PartageImport" p join "DocumentPilotage" d on d."id" = p."documentId"
    where p."documentId" = ${documentId} and ${ACCORD_ACTIF}`
  if (!l[0]) return { absent: true }
  await prisma.$executeRaw`insert into "PartageImportOuverture" ("documentId", "par") values (${documentId}, ${par})`
  const lien = await lienSigneDuCoffre(l[0].chemin, DUREE_LIEN_EQUIPE_S)
  if (!lien) return { erreur: "Le coffre n'a pas rendu de lien : réessaie dans un instant." }
  return { url: lien, expireDans: DUREE_LIEN_EQUIPE_S }
}

// ── Le mail au membre ────────────────────────────────────────────────────────

/** « Ton fichier se lit maintenant » : Resend, comme les mails d'achat. Ne jette pas. */
async function prevenirMembre(userId: string, nom: string): Promise<boolean> {
  try {
    const cle = process.env.RESEND_API_KEY_LIVECLUB?.trim() || process.env.RESEND_API_KEY?.trim()
    if (!cle) return false
    const l = await prisma.$queryRaw<{ email: string | null }[]>`select u.email from auth.users u where u.id::text = ${userId}`
    const email = l[0]?.email
    if (!email) return false
    const mail = mailFichierLu(nom)
    const { error } = await new Resend(cle).emails.send({
      from: process.env.ACHAT_FROM_EMAIL?.trim() || `AO Knowledge <${SUPPORT_MAIL}>`,
      to: email,
      replyTo: SUPPORT_MAIL,
      subject: mail.objet,
      html: mail.html,
      text: mail.texte,
    })
    if (error) console.warn(`[pilotage/nuit] mail non parti : ${String(error.name ?? 'erreur').slice(0, 80)}`)
    return !error
  } catch (err) {
    console.warn(`[pilotage/nuit] mail non parti : ${err instanceof Error ? err.name : 'erreur'}`)
    return false
  }
}

// ── La passe de nuit ─────────────────────────────────────────────────────────

export type BilanNuit = {
  echus: number; lus: number; confiesAuto: number; signaux: number; resolus: number; mails: number
  erreurs: number; membresArretes: number; restants: number; relus: number; coupe: boolean
}

/**
 * 1. Les accords echus tombent. 2. Les fichiers en attente, par membre, les
 * plus anciens d'abord, tant que son compteur le permet ; un fichier qui reste
 * non reconnu est confie si le reglage est actif, sinon un signal. 3. Les
 * fichiers confies sont relus sans IA ; lus maintenant : resolus, mail court.
 * Bornee par `finFile` (etape 2) et `fin` (etape 3) ; ce qui reste attend le
 * lendemain (les plus anciens d'abord, relueLe pour les confies).
 */
export async function passeDeNuit(o: { finFile: number; fin: number }): Promise<BilanNuit> {
  const b: BilanNuit = { echus: 0, lus: 0, confiesAuto: 0, signaux: 0, resolus: 0, mails: 0, erreurs: 0, membresArretes: 0, restants: 0, relus: 0, coupe: false }
  const reste = (limite: number) => Date.now() < limite

  b.echus = await prisma.$executeRaw`delete from "PartageImport" where "jusquAu" <= now()`

  // 2. La file d'attente.
  const membres = await prisma.$queryRaw<{ userId: string }[]>`
    select "userId" from "DocumentPilotage" where "file" = 'attente'
    group by "userId" order by min("createdAt") asc limit 1000`
  membres: for (const { userId } of membres) {
    if (!reste(o.finFile)) { b.coupe = true; break }
    const docs = await prisma.documentPilotage.findMany({
      where: { userId, file: 'attente' }, orderBy: { createdAt: 'asc' }, take: 100, select: { id: true },
    })
    let etat = await quotaDuMembre(userId)
    let reglage: boolean | null = null
    for (const { id } of docs) {
      if (!reste(o.finFile)) { b.coupe = true; break membres }
      try {
        const original = await originalDocument(userId, id)
        if ('absent' in original) continue
        if ('erreur' in original) { b.erreurs++; continue }
        const lu = await lireOriginal(userId, original, etat)
        if ('epuise' in lu) { b.membresArretes++; break }
        if ('erreur' in lu) {
          b.erreurs++
          if (lu.indisponible) break membres
          continue
        }
        if (!(await poserLectureNuit(id, lu.lecture, { resolu: false }))) continue
        b.lus++
        if (lu.ia) etat = await quotaDuMembre(userId)
        if (estNonReconnu(lu.lecture)) {
          reglage ??= await lireReglage(userId)
          if (reglage) {
            if (await poserPartage(userId, id, { nature: null, attente: [], precision: null }, { auto: true })) b.confiesAuto++
          } else {
            const issue = await enregistrerSignal({
              app: 'pilotage', cle: 'pilotage.import_releve_non_reconnu',
              contexte: contexteServeur('pilotage.import_releve_non_reconnu', { extension: extensionDuNom(original.nom) || 'aucune' }),
              personne: personneCompte(userId),
            })
            if (issue === 'ecrit') b.signaux++
          }
        }
      } catch (err) {
        b.erreurs++
        console.warn(`[pilotage/nuit] fichier en file non lu : ${erreurCourte(err)}`)
      }
    }
  }

  // 3. Les fichiers confies, relus sans IA avec le lecteur a jour.
  const confies = await prisma.$queryRaw<{ documentId: string; userId: string }[]>`
    select p."documentId", p."userId" from "PartageImport" p
    where p."resoluLe" is null and p."jusquAu" > now()
    order by coalesce(p."relueLe", p."accordLe") asc limit 500`
  for (const c of confies) {
    if (!reste(o.fin)) { b.coupe = true; break }
    try {
      await prisma.$executeRaw`update "PartageImport" set "relueLe" = now() where "documentId" = ${c.documentId}`
      const original = await originalDocument(c.userId, c.documentId)
      if (!('octets' in original)) continue
      b.relus++
      const lu = await lireOriginal(c.userId, original, null)
      if (!('lecture' in lu) || estNonReconnu(lu.lecture)) continue
      if (!(await poserLectureNuit(c.documentId, lu.lecture, { resolu: true }))) continue
      await prisma.$executeRaw`update "PartageImport" set "resoluLe" = now() where "documentId" = ${c.documentId}`
      b.resolus++
      if (await prevenirMembre(c.userId, original.nom)) b.mails++
    } catch (err) {
      b.erreurs++
      console.warn(`[pilotage/nuit] fichier confie non relu : ${erreurCourte(err)}`)
    }
  }

  const r = await prisma.documentPilotage.count({ where: { file: 'attente' } })
  b.restants = r
  return b
}
