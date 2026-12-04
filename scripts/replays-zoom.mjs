#!/usr/bin/env node
/**
 * LES REPLAYS ZOOM DU LIVE CLUB : LA BASE DU CIRCUIT DE VALIDATION (28/11/2026, brief
 * D:\7_Agents\briefs\2026-11-28-replays-zoom-circuit-validation.md).
 * Logique pure et textes : src/lib/academie/replays-zoom-pur.ts (scripts/verifier-replays-zoom.mjs).
 *
 * Appele par le passage de Windows (D:\6_Societe\Pilotage\Academie\catalogue\outils\replays_zoom.py), une
 * commande par appel, entree JSON sur stdin, sortie JSON sur la DERNIERE ligne de stdout. Base : role postgres
 * du journal (DATABASE_URL de .env.local), comme lives-programme.mjs : academie_lives est fermee a la cle de
 * service, et academie_replays_zoom aussi (migration 20261128235000_academie_replays_zoom.sql).
 *
 *   calendrier --du ISO --au ISO      les lives de Mel et d'Adrien (aok_lives_entre + cockpit_lives_ajoutes)
 *              [--animateur brice]    (04/12) les lives de Brice a la place (Google Meet, replays_meet.py)
 *   rapprocher                        stdin { lives, enregistrements } -> paires, sans live, sans enregistrement
 *   apercu                            stdin { infos } -> les textes, sans rien ecrire (simulation)
 *   destinataires                     Brice et Mel (cockpit_telegram_comptes), Adrien (admins du Live Club), filtres
 *                                     par DESTINATAIRES_ACTIFS (30/11 : Adrien hors boucle)
 *   demande-destinataires --id N      applique DESTINATAIRES_ACTIFS a une demande en attente (rien n'est envoye)
 *   demande-creer                     stdin { cle, zoom_uuid, infos, signaux } -> la demande (une par cle)
 *                                     (04/12) cle LCZ-... (Zoom, zoom_uuid exige) ou DRV-AAAA-MM-JJ-abc-defg-hij
 *                                     (live Google Meet de Brice, sans zoom_uuid : migration 20261204090000)
 *   demande-messages                  stdin { id, messages: [{ telegram_id, message_id }] }
 *   demande-lire --cle CLE            statut, decide_par, decide_le, relance_le
 *   demande-relance --id N            la relance, UNE fois, si personne n'a tranche (statut relu ici) ;
 *                                     stdin { brouillon } (04/12) : la lecon est restee en brouillon
 *   demande-publie                    stdin { id, slug } : 'valide' -> 'publie' (depuis le 30/11 au soir : la video
 *                                     est postee dans le sujet Replay ; la lecon, elle, est en ligne sans clic)
 *
 * Aucune cle ni aucun identifiant Telegram n'est ecrit dans un journal ; ils ne sortent que sur stdout, vers
 * le passage qui envoie.
 */
import { readFileSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'
import * as R from '../src/lib/academie/replays-zoom-pur.ts'
import { ADMINS } from '../src/lib/academie/lives-programme.ts'

/**
 * QUI RECOIT LES DEMANDES (et la relance). Brice, 30/11 : « Adrien ne peut pas encore recevoir les demandes
 * puisqu'il n'a meme pas encore connaissance ni du bot, ni du cockpit. » Pour le remettre : ajouter 'Adrien'.
 * La relance et la commande demande-destinataires appliquent aussi cette liste aux demandes deja en base.
 */
const DESTINATAIRES_ACTIFS = ['Brice', 'Mélanie']
const actifs = (dest) => dest.filter(d => DESTINATAIRES_ACTIFS.includes(d.qui))

const args = process.argv.slice(2)
const cmd = args[0]
const opt = (nom) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? args[i + 1] : undefined }
const entree = () => { try { const t = readFileSync(0, 'utf8'); return t.trim() ? JSON.parse(t) : {} } catch { return {} } }
const sortir = (o) => { process.stdout.write(`\n${JSON.stringify(o)}\n`) }

let prisma = null
const base = () => (prisma ??= new PrismaClient())
const lire = (sql, ...v) => base().$queryRawUnsafe(sql, ...v)

function isoDe(v) {
  const d = v instanceof Date ? v : new Date(String(v))
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

async function calendrier(du, au, qui) {
  if (!isoDe(du) || !isoDe(au)) throw new Error('--du et --au : dates ISO attendues')
  // (04/12) --animateur brice : les lives de Brice (Google Meet), pour les passages de replays_meet.py.
  const animateurDe = qui === 'brice' ? R.animateurBrice : R.animateurDuCircuit
  const prog = await lire(
    `select cle, titre, animateur, debut, duree_min, acces, statut, type_live
       from public.aok_lives_entre($1::timestamptz, $2::timestamptz)
      where statut = 'prevu' and debut >= $1::timestamptz and debut < $2::timestamptz
      order by debut`, du, au)
  const ajouts = await lire(
    `select id, intervenant, offre_id, debut from public.cockpit_lives_ajoutes
      where debut >= $1::timestamptz and debut < $2::timestamptz order by debut`, du, au)
  const lives = []
  for (const l of prog) {
    const animateur = animateurDe(l.animateur)
    if (!animateur) continue
    lives.push({ cle: `prog:${l.cle}`, debut: isoDe(l.debut), animateur, titre: String(l.titre ?? '').slice(0, 120) || 'Live Club',
      source: 'programme', acces: l.acces, type_live: l.type_live ?? null, duree_min: l.duree_min })
  }
  // Un live du flyer (cockpit_lives_ajoutes) deja au programme a 30 min pres : un seul live, l'animateur complete.
  for (const a of ajouts) {
    const animateur = animateurDe(a.intervenant)
    if (!animateur) continue
    const debut = isoDe(a.debut)
    const meme = lives.find(l => Math.abs(new Date(l.debut).getTime() - new Date(debut).getTime()) <= R.TOLERANCE_MIN * 60_000)
    if (meme) {
      if (!meme.animateur.includes('Adrien') && animateur.includes('Adrien')) meme.animateur = 'Mélanie et Adrien'
      continue
    }
    lives.push({ cle: `ajout:${a.id}`, debut, animateur,
      titre: qui === 'brice' ? 'Live de Brice' : 'Live Club avec Adrien', source: 'ajout', acces: a.offre_id === 'live-club' ? 'live_club' : String(a.offre_id ?? ''), type_live: null, duree_min: null })
  }
  lives.sort((a, b) => a.debut.localeCompare(b.debut))
  return lives
}

async function destinataires() {
  const comptes = await lire(`select telegram_id, libelle from public.cockpit_telegram_comptes where diffusion = 'equipe' order by cree_le`)
  const out = []
  for (const c of comptes) {
    const lib = String(c.libelle ?? '').toLowerCase()
    const qui = lib === 'brice' ? 'Brice' : lib === 'melanie' ? 'Mélanie' : null
    const id = Number(c.telegram_id)
    if (qui && Number.isSafeInteger(id) && id > 0) out.push({ qui, telegram_id: id })
  }
  const adrien = Object.entries(ADMINS).find(([, v]) => v === 'Adrien')
  if (adrien && !out.some(d => d.telegram_id === Number(adrien[0]))) out.push({ qui: 'Adrien', telegram_id: Number(adrien[0]) })
  return actifs(out)
}

function infosDe(o) {
  const i = o?.infos ?? o ?? {}
  return {
    titre: String(i.titre ?? ''), animateur: String(i.animateur ?? ''), debut: isoDe(i.debut) ?? '',
    duree_s: Number.isFinite(Number(i.duree_s)) ? Number(i.duree_s) : null,
    participants: Number.isFinite(Number(i.participants)) && i.participants !== null ? Number(i.participants) : null,
    nature: R.NATURES.includes(i.nature) ? i.nature : null,
    nature_raison: typeof i.nature_raison === 'string' ? i.nature_raison : null,
    hors_calendrier: i.hors_calendrier === true,
    masterclass: typeof i.masterclass === 'string' && i.masterclass ? i.masterclass : null,
    lien: R.lienAcademie(i.lien),
    controle: typeof i.controle === 'string' && i.controle ? i.controle.slice(0, 200) : null,
    meet: i.meet === true,
    brouillon: i.brouillon === true,
  }
}

// (04/12) Cle d'une demande : LCZ-... (enregistrement Zoom, zoom_uuid exige) ou DRV-... (live Google Meet de Brice,
// enregistrement sur le Drive : pas de zoom_uuid).
const CLE_ZOOM = /^LCZ-\d{4}-\d{2}-\d{2}-[0-9a-f]{8}$/
const CLE_MEET = /^DRV-\d{4}-\d{2}-\d{2}-[a-z]{3}-[a-z]{4}-[a-z]{3}$/

function textes(infos, id) {
  return {
    texte: R.texteDemande(infos), relance: R.texteRelance(infos),
    deja_valide: R.texteDejaDecide(infos, 'valide', 'Brice'), deja_refuse: R.texteDejaDecide(infos, 'refuse', 'Brice'),
    confirmation_publier: R.texteConfirmation(infos, 'publier'), confirmation_refus: R.texteConfirmation(infos, 'ne_pas_publier'),
    clavier: R.clavierDemande(id), signaux: R.signauxRouges(infos),
  }
}

const LIGNE = `id, cle, titre, animateur, live_debut, duree_s, participants, nature, nature_raison, statut, decide_par, decide_le, relance_le, destinataires`
function infosLigne(l) {
  return { titre: l.titre, animateur: l.animateur, debut: isoDe(l.live_debut), duree_s: l.duree_s, participants: l.participants, nature: l.nature, nature_raison: l.nature_raison }
}

async function main() {
  switch (cmd) {
    case 'calendrier':
      return sortir({ lives: await calendrier(opt('du'), opt('au'), opt('animateur')) })
    case 'rapprocher': {
      const e = entree()
      return sortir(R.rapprocher(e.lives ?? [], e.enregistrements ?? [], Number(e.tolerance_min) || R.TOLERANCE_MIN))
    }
    case 'apercu':
      return sortir(textes(infosDe(entree()), 0))
    case 'destinataires':
      return sortir({ destinataires: await destinataires() })
    case 'demande-creer': {
      const e = entree()
      const infos = infosDe(e)
      const cle = String(e.cle ?? '')
      const zoomUuid = String(e.zoom_uuid ?? '')
      const cleOk = (CLE_ZOOM.test(cle) && zoomUuid) || CLE_MEET.test(cle)
      if (!cleOk || !infos.debut) throw new Error('demande illisible')
      const dest = await destinataires()
      if (dest.length === 0) throw new Error('aucun destinataire')
      await lire(
        `insert into public.academie_replays_zoom (cle, zoom_uuid, live_debut, animateur, titre, duree_s, participants, nature, nature_raison, signaux, destinataires)
         values ($1, $2, $3::timestamptz, $4, $5, $6, $7, $8, $9, $10::text[], $11::jsonb)
         on conflict (cle) do nothing`,
        cle, zoomUuid || null, infos.debut, infos.animateur.slice(0, 60), infos.titre.slice(0, 200),
        infos.duree_s === null ? null : Math.round(infos.duree_s), infos.participants, infos.nature, infos.nature_raison?.slice(0, 400) ?? null,
        R.signauxRouges(infos), JSON.stringify(dest))
      const l = (await lire(`select ${LIGNE} from public.academie_replays_zoom where cle = $1`, cle))[0]
      const id = Number(l.id)
      // Le statut est relu : une demande deja tranchee ne repart jamais.
      if (l.statut !== 'en_attente_validation' || (l.destinataires ?? []).some(d => d.message_id)) {
        return sortir({ id, statut: l.statut, texte: null })
      }
      // (04/12) Les lignes que la base ne garde pas (lien de la lecon, controle, pas au calendrier, Masterclass, Meet,
      // brouillon) viennent de l'entree : avant, seul l'apercu les montrait, la vraie demande les perdait.
      return sortir({ id, statut: l.statut, ...textes({ ...infos, ...infosLigne(l) }, id), destinataires: R.lireDestinataires(l.destinataires) })
    }
    case 'demande-messages': {
      const e = entree()
      const id = Number(e.id)
      const l = (await lire(`select destinataires from public.academie_replays_zoom where id = $1`, id))[0]
      if (!l) throw new Error('demande introuvable')
      const vus = new Map((e.messages ?? []).map(m => [Number(m.telegram_id), Number(m.message_id)]))
      const dest = R.lireDestinataires(l.destinataires).map(d => vus.has(d.telegram_id) ? { ...d, message_id: vus.get(d.telegram_id) } : d)
      await lire(`update public.academie_replays_zoom set destinataires = $2::jsonb, maj_le = now() where id = $1`, id, JSON.stringify(dest))
      return sortir({ id, messages: dest.filter(d => d.message_id).length })
    }
    case 'demande-lire': {
      const l = (await lire(`select ${LIGNE} from public.academie_replays_zoom where cle = $1`, String(opt('cle') ?? '')))[0]
      if (!l) return sortir({ statut: null })
      return sortir({ id: Number(l.id), statut: l.statut, decide_par: l.decide_par, decide_le: isoDe(l.decide_le), relance_le: l.relance_le ? isoDe(l.relance_le) : null })
    }
    case 'demande-relance': {
      const id = Number(opt('id'))
      const l = (await lire(
        `update public.academie_replays_zoom set relance_le = now(), maj_le = now()
          where id = $1 and statut = 'en_attente_validation' and relance_le is null
          returning ${LIGNE}`, id))[0]
      if (!l) return sortir({ id, texte: null })
      return sortir({ id, texte: R.texteRelance({ ...infosLigne(l), brouillon: entree().brouillon === true }), clavier: R.clavierDemande(id), destinataires: actifs(R.lireDestinataires(l.destinataires)) })
    }
    case 'demande-destinataires': {
      // Applique DESTINATAIRES_ACTIFS a une demande deja en base (encore en attente) : un retire ne recoit plus ni
      // relance ni « Deja valide par X », et ne peut plus trancher. Idempotent. Rien n'est envoye.
      const id = Number(opt('id'))
      const l = (await lire(`select destinataires from public.academie_replays_zoom where id = $1 and statut = 'en_attente_validation'`, id))[0]
      if (!l) return sortir({ id, retires: [] })
      const avant = R.lireDestinataires(l.destinataires)
      const apres = actifs(avant)
      if (apres.length === avant.length) return sortir({ id, retires: [] })
      if (apres.length === 0) throw new Error('plus aucun destinataire : rien change')
      await lire(`update public.academie_replays_zoom set destinataires = $2::jsonb, maj_le = now() where id = $1 and statut = 'en_attente_validation'`, id, JSON.stringify(apres))
      return sortir({ id, retires: avant.filter(d => !apres.includes(d)).map(d => d.qui) })
    }
    case 'demande-publie': {
      const e = entree()
      const n = await base().$executeRawUnsafe(
        `update public.academie_replays_zoom set statut = 'publie', slug = $2, publie_le = now(), maj_le = now()
          where id = $1 and statut = 'valide'`, Number(e.id), String(e.slug ?? '').slice(0, 200))
      return sortir({ id: Number(e.id), publie: n === 1 })
    }
    default:
      throw new Error(`commande inconnue : ${cmd ?? '(aucune)'}`)
  }
}

main()
  .catch((err) => { sortir({ erreur: (err instanceof Error ? err.message : String(err)).split('\n').filter(Boolean).slice(-1)[0]?.slice(0, 300) }); process.exitCode = 1 })
  .finally(() => prisma?.$disconnect())
