#!/usr/bin/env node
/**
 * LA TACHE DES LIVES DU PROGRAMME (15/11/2026, brief
 * D:\7_Agents\briefs\2026-11-15-academie-lives-programme-et-replays.md, cartes 378 et 379).
 * Logique pure : src/lib/academie/lives-programme.ts (verifiee par scripts/verifier-lives.mjs).
 *
 * Ce que fait un passage (commande « tourner », lancee par la tache Windows AOK-Lives) :
 *   1. le programme de la semaine, s'il n'est pas encore lu (le dimanche a 23 h, le lundi a 12 h 45 et
 *      15 h, puis chaque matin a 7 h 30 tant qu'il manque ; il arrive parfois le lundi midi) : la derniere image de programme du sujet Annonce (photo d'un admin, sans lien),
 *      lue par Claude (vision, JSON relu champ par champ), ecrite dans academie_lives (lives ponctuels,
 *      cree_par = 'programme', jamais en double, jamais sur une saisie a la main) ;
 *   2. le lien : pour chaque live dont la fenetre est ouverte (30 min avant le debut a 5 min apres), le lien
 *      Zoom ou Meet poste dans Annonce par un admin, rapproche par l'heure et l'intervenant ;
 *   3. le replay : le lendemain d'un live (9 h et 15 h), la lecon de Rediffusion des Lives (Mel, Adrien) ou
 *      le lien YouTube poste par Brice ;
 *   4. un doute : rien n'est ecrit sur ce point, une alerte part a l'equipe (Agent AOK, comptes
 *      cockpit_telegram_comptes en diffusion 'equipe'), une seule fois par point et par destinataire ;
 *      (07/12/2026) un flyer lu : le PROGRAMME ENTIER de la semaine part a l'equipe (P.texteProgramme),
 *      jour par jour, personnalise (« toi »), apres l'agenda ; chaque destinataire est journalise
 *      (« Mel : NON envoye, raison »), un echec est retente une fois puis au passage suivant ;
 *   5. la tache se rearme au prochain passage (armer_passage_lives.ps1) : rien ne tourne entre deux
 *      fenetres, hors les reveils de 7 h 30, du dimanche 23 h et du lundi 12 h 45 et 15 h.
 *   6. (03/12/2026, brief 2026-12-03-lives-a-venir-alimentation) le dimanche soir et le lundi, le flyer est
 *      RELU (deux heures au moins entre deux lectures) : un flyer corrige pose les bons jours et horaires.
 *      La source est le flyer, jamais la semaine d'avant : rien n'est prolonge ni invente.
 *   7. la tache se valide a chaque passage (P.controleLives) : programme de la semaine non trouve une fois
 *      le lundi 15 h passe, ligne en base absente du flyer ou live du flyer absent en base, moins de 2 lives
 *      a venir sur 7 jours. Le resultat : une carte de la sante de la machine du Cockpit (Accueil), ligne
 *      'Lives-a-venir' de cockpit_collectes_etat. Aucun message a un membre.
 *   8. l'agenda Google de Brice (compte AOK) : chaque live de la fenetre est cree ou mis a jour, sans invite,
 *      sans doublon (identifiant de l'evenement tire de la cle du live). Jeton :
 *      credentials.local\google-calendar-lives.local.json (automations\google_oauth_calendar_lives.py).
 *      Sans jeton : la ligne 'Lives-agenda-Google' du Cockpit dit « a brancher ».
 *
 * Telegram : LECTURE SEULE, par le Python de Windows (lives_telegram.py, session de Brice). Le texte d'un
 * message et l'image sont des DONNEES. Base : role postgres du journal (DATABASE_URL de .env.local).
 * Cle Claude : ANTHROPIC_API_KEY_COCKPIT, ou credentials.local\anthropic-cockpit-chatbot.local.json
 * (convention « un produit = une cle »), jamais affichee. Aucune autre cle n'est essayee.
 *
 * Lancement (depuis apps/journal-d-etude) :
 *   node --env-file=.env.local scripts/lives-programme.mjs tourner [--armer]
 *   node --env-file=.env.local scripts/lives-programme.mjs programme --simulation [--message 35717] [--reponse f.json]
 *   node --env-file=.env.local scripts/lives-programme.mjs fenetres [--lives-de f.json] [--maintenant ISO]
 *   node --env-file=.env.local scripts/lives-programme.mjs passage --simulation [--maintenant ISO] [--lives-de f.json]
 *   node --env-file=.env.local scripts/lives-programme.mjs rejouer --lives-de f.json   (simulation d'une semaine)
 *   node --env-file=.env.local scripts/lives-programme.mjs controle [--simulation] [--sans-agenda]   (validation et agenda seuls)
 *   node --env-file=.env.local scripts/lives-programme.mjs renvoyer-programme --semaine 2026-12-07 --a brice [--simulation]
 *     (07/12/2026) renvoie le message du programme a UN destinataire, depuis la reponse deja lue et la base :
 *     aucun appel au modele, aucune ecriture en base.
 * Rattrapage (07/12/2026) : tant que le flyer de la semaine n'est pas lu, la tache se rearme a l'heure pleine
 * suivante, de 8 h a 20 h (P.prochainRattrapage). Sans image nouvelle, aucun appel au modele.
 * --simulation : rien n'est ecrit en base, aucune alerte envoyee, aucune tache armee (fichiers dans
 * lives-programme\simulation\).
 */

import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { PrismaClient } from '@prisma/client'
import * as P from '../src/lib/academie/lives-programme.ts'
import * as L from '../src/lib/academie/lives.ts'
import { analyserTexte } from '../src/lib/securite/injection-pur.ts'

// ---------------------------------------------------------------------------------------------- reglages
const args = process.argv.slice(2)
const COMMANDE = args[0]
const opt = (nom) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? args[i + 1] : undefined }
const drapeau = (nom) => args.includes(`--${nom}`)
const SIM = drapeau('simulation') || COMMANDE === 'rejouer'
const ARMER = drapeau('armer') && !SIM
const MAINTENANT = opt('maintenant') ? Date.parse(opt('maintenant')) : Date.now()
if (!Number.isFinite(MAINTENANT)) throw new Error('--maintenant illisible')

const RACINE = process.env.AOK_LIVES_DOSSIER ?? '/mnt/d/6_Societe/Pilotage/Academie/catalogue/lives-programme'
const DOSSIER = SIM ? `${RACINE}/simulation` : RACINE
const HELPER = process.env.AOK_LIVES_TELEGRAM ?? 'D:\\6_Societe\\Pilotage\\Academie\\catalogue\\outils\\lives_telegram.py'
const ARMER_PS1 = process.env.AOK_LIVES_ARMER ?? 'D:\\6_Societe\\Pilotage\\Academie\\catalogue\\outils\\armer_passage_lives.ps1'
const PYTHON = process.env.AOK_PYTHON ?? 'python.exe'
const CRED = process.env.AOK_CREDENTIALS ?? '/mnt/d/6_Societe/Pilotage/Data-Performance/credentials.local'
const MINUTE = 60_000
const JOUR = 86_400_000

const versWindows = (p) => p.replace(/^\/mnt\/([a-z])\//, (_, d) => `${d.toUpperCase()}:\\`).replace(/\//g, '\\')
const versWsl = (p) => p.replace(/^([A-Za-z]):[\\/]/, (_, d) => `/mnt/${d.toLowerCase()}/`).replace(/\\/g, '/')

mkdirSync(DOSSIER, { recursive: true })

// ---------------------------------------------------------------------------------------------- journal et etat
function log(...morceaux) {
  const ligne = `${new Date().toISOString()} ${SIM ? '[SIMULATION] ' : ''}${morceaux.join(' ')}`
  console.log(ligne)
  try { appendFileSync(`${DOSSIER}/lives-programme.log`, ligne + '\n') } catch { /* le journal ne casse jamais un passage */ }
}

const CHEMIN_ETAT = `${DOSSIER}/etat.json`
const etat = existsSync(CHEMIN_ETAT) ? JSON.parse(readFileSync(CHEMIN_ETAT, 'utf8')) : {}
etat.programme ??= {}
etat.alertes ??= {}
const sauverEtat = () => writeFileSync(CHEMIN_ETAT, JSON.stringify({ ...etat, maj_le: new Date().toISOString() }, null, 1))

// ---------------------------------------------------------------------------------------------- base
const prisma = new PrismaClient()
const lire = (sql, ...v) => prisma.$queryRawUnsafe(sql, ...v)
async function ecrire(sql, ...v) {
  if (SIM) throw new Error('ecriture demandee en simulation (bug)')
  return prisma.$queryRawUnsafe(sql, ...v)
}
const colonneAbsente = (e) => /42703|column .* does not exist/i.test(e instanceof Error ? e.message : String(e))

/** Les lives de [du, au[ (aok_lives_entre), ou ceux d'un fichier (--lives-de, simulation). */
async function lireLives(du, au) {
  if (opt('lives-de')) {
    const f = JSON.parse(readFileSync(versWsl(opt('lives-de')), 'utf8'))
    return (f.lives ?? f).filter(l => Date.parse(l.debut) < au && Date.parse(l.debut) + (l.horaire_a_definir ? JOUR : l.duree_min * MINUTE) > du)
  }
  return lire(L.SQL_ENTRE, new Date(du), new Date(au))
}

// ---------------------------------------------------------------------------------------------- Telegram (lecture seule)
function telegram(...a) {
  const r = spawnSync(PYTHON, [HELPER, ...a], { cwd: '/mnt/d', encoding: 'utf8', timeout: 240_000, maxBuffer: 50 * 1024 * 1024 })
  if (r.error) throw new Error(`Telegram : ${r.error.message}`)
  const derniere = (r.stdout ?? '').trim().split('\n').pop() ?? ''
  let j
  try { j = JSON.parse(derniere) } catch { throw new Error(`Telegram : reponse illisible (code ${r.status})`) }
  if (!j.ok) throw new Error(`Telegram : ${j.erreur ?? 'erreur'}`)
  return j
}

const messagesEntre = (sujets, du, au) =>
  telegram('messages', '--sujets', sujets, '--depuis', new Date(du).toISOString(), '--jusqua', new Date(au).toISOString()).messages

// ---------------------------------------------------------------------------------------------- secrets (jamais affiches)
function secret(env, fichier, champ) {
  if (process.env[env]?.trim()) return process.env[env].trim()
  try { return JSON.parse(readFileSync(`${CRED}/${fichier}`, 'utf8'))[champ]?.trim() || null } catch { return null }
}

// ---------------------------------------------------------------------------------------------- alertes
/** L'equipe a prevenir : chaque compte avec son nom (Brice, Mel, Adrien, ou son libelle). Jamais l'identifiant dans le journal. */
async function equipe() {
  return P.destinatairesEquipe(await lire(P.SQL_EQUIPE))
}

/** (07/12/2026) Le message du programme seulement : l'equipe + les animateurs (Brice, Mel, Adrien), sans exiger l'allowlist. */
async function destinatairesDuProgramme() {
  return P.destinatairesProgramme(await lire(P.SQL_EQUIPE), await lire(P.SQL_ANIMATEURS))
}

const attendre = (ms) => new Promise(r => setTimeout(r, ms))

/** Un envoi Telegram, retente une fois (erreur reseau, 429, 5xx). Rend { ok } ou { ok: false, raison } (sans identifiant). */
async function envoyerTelegram(jeton, chatId, texte) {
  for (let essai = 1; ; essai++) {
    let raison
    let reessayer = true
    let pause = 3000
    try {
      const r = await fetch(`https://api.telegram.org/bot${jeton}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: Number(chatId), text: texte, link_preview_options: { is_disabled: true } }),
      })
      const j = await r.json().catch(() => ({}))
      if (j.ok) return { ok: true }
      const code = j.error_code ?? r.status
      raison = `Telegram ${code}${j.description ? ` ${j.description}` : ''}`
      reessayer = code === 429 || code >= 500
      if (j.parameters?.retry_after) pause = Math.min(30, j.parameters.retry_after) * 1000
    } catch (e) {
      raison = `reseau : ${e instanceof Error ? e.message : String(e)}`
    }
    if (!reessayer || essai >= 2) return { ok: false, raison }
    await attendre(pause)
  }
}

/**
 * Une alerte a l'equipe, une fois par cle ET par destinataire (07/12/2026 : un destinataire rate repart
 * au passage suivant ; une ancienne cle globale vaut pour tous). texte(nom) : un texte par destinataire.
 * a : un seul destinataire (renvoyer-programme). forcer : sans regarder les envois passes.
 * pour : la liste des destinataires (par defaut l'equipe ; le programme y ajoute les animateurs).
 */
async function alerter(cle, titre, lignes, { texte = null, a = null, forcer = false, pour = equipe } = {}) {
  if (!texte && !lignes.length) return
  const fabriquer = texte ?? (() => P.texteAlerte(titre, lignes))
  let destinataires = await pour()
  if (a) destinataires = destinataires.filter(d => P.estLeDestinataire(d, a))
  if (!destinataires.length) { log(`alerte « ${titre} » : aucun destinataire${a ? ` « ${a} »` : ''} (cockpit_telegram_comptes : equipe${pour === equipe ? '' : ' et animateurs'})`); return }
  const aFaire = forcer ? destinataires : destinataires.filter(d => !etat.alertes[cle] && !etat.alertes[`${cle}|${d.nom}`])
  if (!aFaire.length) { log(`alerte deja envoyee (${cle}) : pas de doublon`); return }
  if (SIM) {
    for (const d of aFaire) {
      log(`ALERTE pour ${d.nom} (simulation, NON envoyee) :\n${fabriquer(d.nom)}`)
      if (!forcer) etat.alertes[`${cle}|${d.nom}`] = new Date(MAINTENANT).toISOString()
    }
    return
  }
  const jeton = secret('TELEGRAM_BOT_TOKEN_COCKPIT', 'telegram-cockpit.local.json', 'bot_token')
  if (!jeton) { log(`alerte « ${titre} » impossible : jeton du bot du cockpit absent`); return }
  let livres = 0
  for (const d of aFaire) {
    const r = await envoyerTelegram(jeton, d.telegram_id, fabriquer(d.nom))
    if (r.ok) { livres++; etat.alertes[`${cle}|${d.nom}`] = new Date().toISOString() }
    log(`  ${d.nom} : ${r.ok ? 'envoye' : `NON envoye, ${r.raison}${forcer ? '' : ' (repart au prochain passage)'}`}`)
  }
  log(`alerte « ${titre} » : ${livres}/${aFaire.length} destinataire(s)`)
}

// ---------------------------------------------------------------------------------------------- Claude (vision)
async function lireImage(cheminImage) {
  const cle = secret('ANTHROPIC_API_KEY_COCKPIT', 'anthropic-cockpit-chatbot.local.json', 'api_key')
  if (!cle) throw new Error("cle Claude absente (ANTHROPIC_API_KEY_COCKPIT ou credentials.local\\anthropic-cockpit-chatbot.local.json) : aucune autre cle n'est essayee")
  const octets = readFileSync(versWsl(cheminImage))
  const type = octets[0] === 0x89 ? 'image/png' : octets[0] === 0x52 ? 'image/webp' : 'image/jpeg'
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const client = new Anthropic({ apiKey: cle })
  // Repli serveur sur refus (« default »), comme le recommande la doc pour claude-opus-5-5.
  const rep = await client.beta.messages.create({
    ...P.requeteModele(octets.toString('base64'), type), betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
  })
  log(`lecture de l'image : ${rep.model}, ${rep.usage?.input_tokens ?? '?'} jetons lus, ${rep.usage?.output_tokens ?? '?'} ecrits, fin : ${rep.stop_reason}`)
  if (rep.stop_reason === 'refusal') throw new Error('le modele a refuse de lire l image')
  if (rep.stop_reason === 'max_tokens') throw new Error('reponse coupee (max_tokens)')
  const texte = rep.content.filter(b => b.type === 'text').map(b => b.text).join('')
  return JSON.parse(texte)
}

const estSuspect = (t) => analyserTexte(t, { niveau: 'injection' }).suspect

// ---------------------------------------------------------------------------------------------- 1. le programme
/** Le lundi de la semaine a lire maintenant : le dimanche, celle qui vient ; sinon, la semaine en cours. */
function semaineCible(t) {
  const jour = P.jourParis(t)
  const n = ((new Date(`${jour}T12:00:00Z`).getUTCDay() + 6) % 7) + 1
  const d = new Date(Date.parse(`${jour}T12:00:00Z`) + (n === 7 ? 1 : 1 - n) * JOUR)
  return d.toISOString().slice(0, 10)
}

const pad = (s, n) => String(s).padEnd(n).slice(0, n)

async function programme({ alerteSiAbsent = false } = {}) {
  const forcee = opt('semaine')
  const cible = forcee ?? semaineCible(MAINTENANT)
  const vendredi = P.parisVersIso(new Date(Date.parse(`${cible}T12:00:00Z`) - 3 * JOUR).toISOString().slice(0, 10), '00:00')
  const r = telegram('programme', '--depuis', opt('message') ? '2020-01-01T00:00:00Z' : vendredi,
    '--auteurs', Object.keys(P.ADMINS).join(','), '--sortie', versWindows(`${RACINE}/images`), ...(opt('message') ? ['--message', opt('message')] : []))
  if (!r.message) {
    log(`programme : aucune image de programme dans Annonce depuis le ${P.quandCourt(vendredi)}`)
    if (alerteSiAbsent) await alerter(`programme|${cible}|absent`, 'pas de programme de la semaine', [`Aucune image de programme postée dans Annonce depuis vendredi (semaine du ${cible.slice(8, 10)}/${cible.slice(5, 7)}). Les lives se posent à la main dans le cockpit.`])
    return null
  }
  const semaine = forcee ?? P.semaineDuProgramme(r.message.le)
  log(`programme : image du message ${r.message.id} (postee le ${P.quandCourt(r.message.le)} par ${P.ADMINS[r.message.auteur] ?? '?'}), semaine du ${semaine}`)

  // La reponse du modele : un fichier donne, le cache de cette image, ou un appel.
  const cache = `${RACINE}/reponses/programme-${r.message.id}.json`
  let brut
  if (opt('reponse')) { brut = JSON.parse(readFileSync(versWsl(opt('reponse')), 'utf8')); log(`reponse lue dans ${opt('reponse')} (aucun appel)`) }
  else if (existsSync(cache)) { brut = JSON.parse(readFileSync(cache, 'utf8')); log('reponse deja obtenue pour cette image (cache) : aucun nouvel appel') }
  else {
    // (07/12) Le rattrapage horaire repasse souvent : une image qui ne se lit pas n'est pas relue sans fin.
    etat.lectures_echouees ??= {}
    if ((etat.lectures_echouees[r.message.id] ?? 0) >= 3) {
      log(`programme : l'image du message ${r.message.id} a deja echoue 3 fois a la lecture : aucun nouvel appel au modele`)
      return null
    }
    try {
      brut = await lireImage(r.image)
    } catch (e) {
      etat.lectures_echouees[r.message.id] = (etat.lectures_echouees[r.message.id] ?? 0) + 1
      log(`programme : lecture impossible : ${e.message}`)
      await alerter(`programme|${semaine}|${r.message.id}|lecture`, 'programme illisible', [`L'image du programme (message ${r.message.id}) n'a pas pu être lue : ${e.message}. Les lives se posent à la main.`])
      return null
    }
    mkdirSync(`${RACINE}/reponses`, { recursive: true })
    writeFileSync(cache, JSON.stringify(brut, null, 1))
  }

  const lu = P.lireReponseModele(brut, estSuspect)
  if (!lu.ok) {
    log(`programme : reponse rejetee (${lu.raison})`)
    await alerter(`programme|${semaine}|${r.message.id}|schema`, 'programme illisible', [`La lecture de l'image (message ${r.message.id}) est hors du format attendu (${lu.raison}) : rien n'est écrit.`])
    return null
  }
  const { lives, doutes } = P.livesDuProgramme(lu.programme, semaine, r.message.id)
  doutes.unshift(...lu.doutes)
  if (lu.programme.remarques.length) log(`remarques de la lecture : ${lu.programme.remarques.join(' | ')}`)

  // Ce qui est deja en base : les lignes du programme de cette semaine, et le calendrier de la semaine.
  let lignesProgramme = []
  try { lignesProgramme = await lire(P.SQL_PROGRAMME_SEMAINE, semaine) } catch (e) {
    if (!colonneAbsente(e)) throw e
    log('migration 20261115120000 pas encore appliquee : aucune ligne du programme en base (lu comme vide)')
  }
  const idsProgramme = new Set(lignesProgramme.map(x => x.id))
  const debutSemaine = Date.parse(P.parisVersIso(semaine, '00:00'))
  const calendrier = opt('lives-de') ? [] : await lire(L.SQL_ENTRE, new Date(debutSemaine), new Date(debutSemaine + 7 * JOUR))
  const existants = [
    ...lignesProgramme.map(x => ({ ...x, cle: `p:${x.id}`, debut: new Date(x.debut).toISOString() })),
    ...calendrier.filter(x => !idsProgramme.has(x.live_id)).map(x => ({
      id: x.live_id, cle: x.cle, programme_cle: null, cree_par: x.cree_par ?? null, modifie_par: x.modifie_par ?? null,
      titre: x.titre, animateur: x.animateur, debut: new Date(x.debut).toISOString(), statut: x.statut,
    })),
  ]
  const plan = P.planProgramme(lives, existants)
  for (const d of plan.disparus) doutes.push({ cle: d.cle, raison: `« ${d.titre} » (${d.cle.split('|').slice(1, 3).join(' ')}) n'est plus sur l'image : rien n'est retiré` })

  // Ce qu'on ecrirait.
  const action = (cle) => plan.a_creer.some(x => x.cle === cle) ? 'creer' : plan.a_mettre_a_jour.some(x => x.cle === cle) ? 'mettre a jour'
    : plan.identiques.includes(cle) ? 'deja en base' : plan.proteges.some(x => x.cle === cle) ? 'protege (a la main)'
      : plan.deja_au_calendrier.some(x => x.cle === cle) ? 'deja au calendrier' : '?'
  log(`programme de la semaine du ${semaine} : ${lives.length} live(s) lu(s)`)
  console.log(`  ${pad('jour', 16)} ${pad('heure', 7)} ${pad('intervenants', 14)} ${pad('type', 16)} ${pad('titre', 34)} ${pad('mentions', 20)} action`)
  for (const l of lives) {
    const mentions = [l.a_confirmer ? 'a confirmer' : '', l.horaire_a_definir ? 'horaire a definir' : ''].filter(Boolean).join(', ')
    console.log(`  ${pad(P.quandCourt(l.debut).slice(0, 10), 16)} ${pad(l.horaire_a_definir ? '--:--' : P.heureParis(l.debut), 7)} ${pad(l.animateur, 14)} ${pad(l.type_live ?? '', 16)} ${pad(l.titre, 34)} ${pad(mentions, 20)} ${action(l.cle)}`)
  }
  for (const x of plan.deja_au_calendrier) log(`  deja au calendrier : ${x.cle} (avec ${x.avec})`)

  if (!SIM) {
    let crees = 0
    let majs = 0
    for (const l of plan.a_creer) crees += (await ecrire(P.SQL_PROGRAMME_CREER, ...P.valeursProgramme(l))).length
    for (const l of plan.a_mettre_a_jour) majs += (await ecrire(P.SQL_PROGRAMME_MAJ, ...P.valeursProgramme(l))).length
    log(`programme ecrit : ${crees} cree(s), ${majs} mis a jour, ${plan.identiques.length} deja en base, ${plan.proteges.length} protege(s)`)
  } else log(`simulation : ${plan.a_creer.length} a creer, ${plan.a_mettre_a_jour.length} a mettre a jour, rien n'est ecrit`)

  // (07/12) Le message du programme part apres l'agenda (tourner), pour dire ou sont les lives.
  // (03/12) Les cles du flyer : la validation de chaque passage compare la base a ce flyer-ci
  // (un live du flyer deja pose a la main au calendrier n'a pas de ligne du programme : hors controle).
  const dejaPoses = new Set(plan.deja_au_calendrier.map(x => x.cle))
  etat.programme[semaine] = { message: r.message.id, lu_le: new Date(MAINTENANT).toISOString(), lives: lives.length, cles: lives.map(l => l.cle).filter(c => !dejaPoses.has(c)) }

  // Les lives tels que la tache les verra (fichier de simulation pour « rejouer » et « fenetres »).
  const commeEnBase = lives.map(l => ({
    cle: `p:${l.cle}`, serie_id: null, live_id: `simulation-${l.cle}`, titre: l.titre, animateur: l.animateur, debut: l.debut, duree_min: l.duree_min,
    statut: 'prevu', lien: null, replay: null, horaire_a_definir: l.horaire_a_definir, a_confirmer: l.a_confirmer, type_live: l.type_live, cree_par: P.SOURCE, modifie_par: P.SOURCE,
  }))
  const fichier = `${DOSSIER}/programme-${semaine}.json`
  const auteur = P.ADMINS[r.message.auteur] ?? null
  writeFileSync(fichier, JSON.stringify({ semaine, message: r.message.id, poste_le: r.message.le, auteur, image: r.image, lives: commeEnBase, doutes, plan }, null, 1))
  log(`lives de la semaine ecrits dans ${versWindows(fichier)}`)
  // En simulation d'une semaine passee, les passages se montrent depuis la veille de la semaine.
  montrerFenetres(commeEnBase, SIM && !opt('maintenant') ? Math.min(MAINTENANT, debutSemaine - JOUR) : MAINTENANT)
  return { semaine, lives: commeEnBase, message: r.message.id, poste_le: r.message.le, auteur, lu: lu.programme, livesLus: lives, doutes, plan }
}

// ---------------------------------------------------------------------------------------------- (07/12) le message du programme
/** L'etat reel de la tache (lecture seule en simulation) : l'agenda deja envoye. */
function etatReel() {
  if (!SIM) return etat
  try { return JSON.parse(readFileSync(`${RACINE}/etat.json`, 'utf8')) } catch { return {} }
}

/** Combien des lives du flyer sont en base (lignes du programme non annulees, ou deja poses a la main) et dans l'agenda. */
async function presence(res) {
  let lignes = []
  try { lignes = await lire(P.SQL_PROGRAMME_SEMAINE, res.semaine) } catch (e) { if (!colonneAbsente(e)) throw e }
  const parCle = new Map(lignes.filter(x => x.statut !== 'annule').map(x => [x.programme_cle, x.id]))
  const agenda = etatReel().agenda ?? {}
  const dejaPoses = new Set((res.plan?.deja_au_calendrier ?? []).map(x => x.cle))
  let enBase = 0
  let enAgenda = 0
  for (const l of res.livesLus) {
    if (dejaPoses.has(l.cle)) { enBase++; enAgenda++; continue }
    const id = parCle.get(l.cle)
    if (!id) continue
    enBase++
    if (agenda[`p:${id}`]) enAgenda++
  }
  return { enBase, enAgenda }
}

const cleProgrammeEnvoye = (semaine, message) => `programme|${semaine}|${message}|doutes`

/** Le programme entier de la semaine a l'equipe (un texte par destinataire). */
async function alerterProgramme(res, { a = null, forcer = false } = {}) {
  const { enBase, enAgenda } = await presence(res)
  log(`message du programme : ${res.livesLus.length} live(s) lu(s), ${enBase} en base, ${enAgenda} dans l'agenda`)
  const texte = (nom) => P.texteProgramme({
    semaine: res.semaine, poste_le: new Date(res.poste_le).toISOString(), auteur: res.auteur, lu: res.lu, lives: res.livesLus,
    doutes: res.doutes, en_base: enBase, en_agenda: enAgenda, maintenant: MAINTENANT,
    destinataire: P.INTERVENANTS.includes(nom) ? nom : null,
  })
  await alerter(cleProgrammeEnvoye(res.semaine, res.message), `programme de la semaine du ${res.semaine.slice(8, 10)}/${res.semaine.slice(5, 7)}`, [], { texte, a, forcer, pour: destinatairesDuProgramme })
}

/** Le programme d'une semaine deja lue, refait depuis son fichier et la reponse du modele en cache : aucun appel au modele. */
async function programmeDepuisFichier(semaine) {
  const f = JSON.parse(readFileSync(`${RACINE}/programme-${semaine}.json`, 'utf8'))
  const brut = JSON.parse(readFileSync(`${RACINE}/reponses/programme-${f.message}.json`, 'utf8'))
  const lu = P.lireReponseModele(brut, estSuspect)
  if (!lu.ok) throw new Error(`reponse en cache hors format (${lu.raison})`)
  const { lives, doutes } = P.livesDuProgramme(lu.programme, semaine, f.message)
  doutes.unshift(...lu.doutes)
  for (const d of f.plan?.disparus ?? []) doutes.push({ cle: d.cle, raison: `« ${d.titre} » (${d.cle.split('|').slice(1, 3).join(' ')}) n'est plus sur l'image : rien n'est retiré` })
  let posteLe = f.poste_le
  let auteur = f.auteur ?? null
  if (!posteLe) {
    // Fichier d'avant le 07/12 : la date du message relue dans Telegram (lecture seule).
    const r = telegram('programme', '--depuis', '2020-01-01T00:00:00Z', '--auteurs', Object.keys(P.ADMINS).join(','),
      '--sortie', versWindows(`${RACINE}/images`), '--message', String(f.message))
    if (!r.message) throw new Error(`message ${f.message} introuvable dans Annonce`)
    posteLe = r.message.le
    auteur = P.ADMINS[r.message.auteur] ?? null
  }
  return { semaine, message: f.message, poste_le: posteLe, auteur, lu: lu.programme, livesLus: lives, doutes, plan: f.plan }
}

/** renvoyer-programme --semaine AAAA-MM-JJ --a brice [--simulation] : un seul destinataire, sans relire l'image. */
async function renvoyerProgramme() {
  const semaine = opt('semaine')
  const a = opt('a')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(semaine ?? '') || !a) throw new Error('renvoyer-programme --semaine AAAA-MM-JJ --a <brice|mel|adrien> [--simulation]')
  const res = await programmeDepuisFichier(semaine)
  log(`renvoyer-programme : semaine du ${semaine}, flyer du message ${res.message}, a ${a} (aucun appel au modele, rien n'est ecrit en base)`)
  await alerterProgramme(res, { a, forcer: true })
}

/** Un destinataire du message du programme rate a un passage : nouvel essai (une fois par passage). */
async function rattraperEnvois(semaine) {
  const message = etat.programme[semaine]?.message
  if (!message) return
  const cle = cleProgrammeEnvoye(semaine, message)
  if (etat.alertes[cle]) return
  const manquants = (await destinatairesDuProgramme()).filter(d => !etat.alertes[`${cle}|${d.nom}`])
  if (!manquants.length) return
  log(`message du programme : ${manquants.map(d => d.nom).join(', ')} sans le message, nouvel essai`)
  await alerterProgramme(await programmeDepuisFichier(semaine))
}


// ---------------------------------------------------------------------------------------------- 2 et 3. les passages
/** Un passage a l'instant t : liens des fenetres ouvertes, replays dus. Rend ce qui a ete pose (applique en memoire). */
async function passage(lives, t, sources = {}) {
  const du = P.aFaire(lives, t)
  const bilan = { liens: [], replays: [], doutes: [] }
  if (du.liens.length) {
    const depuis = Math.min(...du.liens.map(l => Date.parse(new Date(l.debut).toISOString()))) - 90 * MINUTE
    const messages = sources.messages ?? messagesEntre('annonce', depuis, t + MINUTE)
    const r = P.rapprocherLiens(du.liens, messages, t)
    for (const p of r.poses) {
      if (!SIM) {
        const ok = (await ecrire(P.SQL_LIEN_TACHE, p.live_id, p.lien)).length
        log(`lien ${ok ? 'pose' : 'NON pose (deja un lien, ou garde de la base)'} : ${p.cle} (message ${p.message} de ${p.auteur})`)
      } else log(`lien trouve : ${p.cle} (message ${p.message} de ${p.auteur}, ${new URL(p.lien).hostname}) : serait pose`)
      const l = lives.find(x => x.cle === p.cle)
      if (l) l.lien = p.lien
      bilan.liens.push(p)
    }
    for (const d of r.doutes) await alerter(`lien|${d.cle ?? ''}|${d.raison}`, 'un lien de live à vérifier', [d.raison])
    bilan.doutes.push(...r.doutes)
    for (const l of du.liensDerniers) {
      if (l.lien || r.poses.some(p => p.cle === l.cle) || r.doutes.some(d => d.cle === l.cle)) continue
      const raison = `${l.titre} avec ${l.animateur ?? '?'} (${P.quandCourt(new Date(l.debut).toISOString())}) : aucun lien posté dans Annonce à l'heure du début`
      bilan.doutes.push({ cle: l.cle, raison })
      await alerter(`lien|${l.cle}|absent`, 'pas de lien pour un live', [raison])
    }
  }
  if (du.replays.length) {
    const jours = du.replays.map(l => P.jourParis(l.debut)).sort()
    const lecons = sources.lecons ?? await lire(P.SQL_LECONS_REPLAY, jours[0], jours[jours.length - 1])
    let pris = new Set()
    if (!sources.messagesReplay) {
      try { pris = new Set((await lire(P.SQL_REPLAYS_PRIS)).map(x => x.replay)) } catch (e) { if (!colonneAbsente(e)) throw e }
    }
    for (const l of lives) if (l.replay) pris.add(l.replay)
    const depuis = Math.min(...du.replays.map(l => Date.parse(new Date(l.debut).toISOString())))
    const messages = sources.messagesReplay ?? messagesEntre('replay,annonce', depuis, t + MINUTE)
    const r = P.rapprocherReplays(du.replays, lecons, messages, t, pris)
    for (const p of r.poses) {
      if (!SIM) {
        const ok = (await ecrire(P.SQL_REPLAY_TACHE, p.live_id, p.replay)).length
        log(`replay ${ok ? 'pose' : 'NON pose (deja un replay, ou garde de la base)'} : ${p.cle} (${p.source})`)
      } else log(`replay trouve : ${p.cle} -> ${p.replay.startsWith('/') ? p.replay : new URL(p.replay).hostname} (${p.source}) : serait pose`)
      const l = lives.find(x => x.cle === p.cle)
      if (l) l.replay = p.replay
      bilan.replays.push(p)
    }
    for (const d of r.doutes) await alerter(`replay|${d.cle ?? ''}|${d.raison}`, 'un replay à vérifier', [d.raison])
    bilan.doutes.push(...r.doutes)
    for (const a of r.attentes) {
      const l = du.replays.find(x => x.cle === a.cle)
      const dernier = du.replaysDerniers.some(x => x.cle === a.cle)
      const quoi = a.raison === 'brouillon' ? 'la leçon de replay est encore en brouillon' : 'aucun replay trouvé'
      log(`replay en attente : ${a.cle} (${quoi})${dernier ? ' : dernier passage' : ''}`)
      if (dernier) {
        const raison = `${l.titre} avec ${l.animateur ?? '?'} (${P.quandCourt(new Date(l.debut).toISOString())}) : ${quoi}. Le coller dans le cockpit si besoin.`
        bilan.doutes.push({ cle: a.cle, raison })
        await alerter(`replay|${a.cle}|${a.raison}`, 'un replay manque', [raison])
      }
    }
  }
  return bilan
}

function montrerFenetres(lives, depuis) {
  const passages = P.passagesDe(lives).filter(p => Date.parse(p.quand) >= depuis - MINUTE)
  const parLive = new Map()
  for (const p of passages) {
    const k = `${p.cle}|${p.genre}`
    if (!parLive.has(k)) parLive.set(k, [])
    parLive.get(k).push(p)
  }
  console.log(`\n  Passages prevus (${passages.length}, heure de Paris) :`)
  for (const liste of parLive.values()) {
    const p = liste[0]
    const quand = p.genre === 'lien'
      ? `${P.quandCourt(liste[0].quand)} a ${P.heureParis(liste[liste.length - 1].quand)}, toutes les ${P.LIEN_PAS_MIN} min (${liste.length} passages)`
      : liste.map(x => P.quandCourt(x.quand)).join(' et ')
    console.log(`  ${pad(p.genre, 6)} ${pad(`${p.titre} (${p.animateur ?? '?'}, ${P.quandCourt(p.debut)})`, 58)} ${quand}`)
  }
  const sans = lives.filter(l => l.horaire_a_definir)
  for (const l of sans) console.log(`  aucun passage du lien : ${l.titre} (${l.animateur}) le ${P.quandCourt(l.debut).slice(0, 10)}, horaire a definir`)
  const prochain = P.prochainPassage(lives, depuis - 2 * MINUTE)
  console.log(`  Prochain reveil : ${prochain ? `${P.quandCourt(prochain.quand)} (${prochain.genre}, ${prochain.titre})` : 'aucun'}\n`)
}

function armer(lives, t, rattrapage = false) {
  const p = P.prochainPassage(lives, t)
  let instant = p ? p.quand : null
  // (07/12) Flyer de la semaine pas encore lu : l'heure pleine suivante (8 h a 20 h), si elle vient avant.
  if (rattrapage) {
    const r = P.prochainRattrapage(t)
    if (!instant || Date.parse(r) < Date.parse(instant)) { instant = r; log(`rattrapage : flyer de la semaine pas encore lu, prochain essai ${P.quandCourt(r)}`) }
  }
  const quand = instant ? `${P.jourParis(instant)} ${P.heureParis(instant)}` : ''
  if (!ARMER) { log(`prochain passage : ${quand || 'aucun'} (tache NON armee${SIM ? ', simulation' : ''})`); return }
  const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ARMER_PS1, '-Quand', quand], { encoding: 'utf8', timeout: 60_000 })
  log(`tache AOK-Lives armee pour ${quand || 'les seuls reveils fixes'} (code ${r.status})${r.status ? ` : ${(r.stderr ?? '').trim().slice(0, 200)}` : ''}`)
}

// ---------------------------------------------------------------------------------------------- 7. la validation (03/12)
/** Une ligne de la sante de la machine du Cockpit (cockpit_collectes_etat). Jamais en simulation. */
async function carteCockpit(tache, libelle, statut, message) {
  if (SIM) { log(`carte du Cockpit (simulation, NON ecrite) : ${tache} ${statut} : ${message}`); return }
  await ecrire(P.SQL_ETAT_TACHE, tache, libelle, statut, null, String(message).slice(0, 1000))
  log(`carte du Cockpit : ${tache} ${statut}`)
}

async function controler(lives) {
  // Les lignes du programme des semaines lues qui touchent la quinzaine (la semaine passee a la suivante).
  const lignesParSemaine = {}
  for (const s of Object.keys(etat.programme)) {
    const debut = Date.parse(`${s}T00:00:00Z`)
    if (debut < MAINTENANT - 8 * JOUR || debut > MAINTENANT + 8 * JOUR || !etat.programme[s].cles) continue
    lignesParSemaine[s] = opt('lives-de') ? [] : await lire(P.SQL_PROGRAMME_SEMAINE, s)
  }
  const c = P.controleLives({ maintenant: MAINTENANT, lives, programmes: etat.programme, lignesParSemaine })
  log(`controle : ${c.statut}, ${c.a_venir} live(s) a venir sur 7 jours${c.points.length ? ` ; ${c.points.join(' ; ')}` : ''}`)
  await carteCockpit(P.TACHE_CONTROLE, "Lives à venir de l'Académie (programme du flyer)", c.statut, c.message)
  return c
}

// ---------------------------------------------------------------------------------------------- 8. l'agenda Google (03/12)
const JETON_AGENDA = 'google-calendar-lives.local.json'
const AGENDA = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

/** Un jeton d'acces de l'agenda (refresh token local, client OAuth de Data-Performance), ou null. Jamais affiche. */
async function jetonAgenda() {
  let jeton, client
  try { jeton = JSON.parse(readFileSync(`${CRED}/${JETON_AGENDA}`, 'utf8')) } catch { return null }
  for (const f of ['google-oauth-client-secret.local.json', 'google-oauth-client.local.json']) {
    try { const j = JSON.parse(readFileSync(`${CRED}/${f}`, 'utf8')); client = j.installed ?? j.web; if (client) break } catch { /* suivant */ }
  }
  if (!jeton?.refresh_token || !client?.client_id) return null
  const corps = new URLSearchParams({ client_id: client.client_id, refresh_token: jeton.refresh_token, grant_type: 'refresh_token' })
  if (client.client_secret) corps.set('client_secret', client.client_secret)
  const r = await fetch(client.token_uri ?? 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: corps })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.access_token) throw new Error(`jeton refuse par Google (${r.status} ${j.error ?? ''})`)
  return j.access_token
}

async function synchroniserAgenda(lives) {
  etat.agenda ??= {}
  // Memoire locale : l'empreinte de chaque evenement deja envoye (seul un changement repart chez Google).
  for (const [cle, v] of Object.entries(etat.agenda)) if (Date.parse(v.debut) < MAINTENANT - 30 * JOUR) delete etat.agenda[cle]
  const aEnvoyer = lives
    .filter(l => Date.parse(new Date(l.debut).toISOString()) >= MAINTENANT - JOUR)
    .map(l => ({ l, corps: P.evenementAgenda(l) }))
    .filter(({ l, corps }) => etat.agenda[l.cle]?.empreinte !== JSON.stringify(corps))
  if (SIM) { log(`agenda (simulation, rien n'est envoye) : ${aEnvoyer.length} evenement(s) a creer ou mettre a jour`); return }
  let acces
  try { acces = await jetonAgenda() } catch (e) {
    await carteCockpit(P.TACHE_AGENDA, "Lives dans l'agenda Google de Brice", 'erreur', `Jeton de l'agenda refusé : ${e.message}. Relancer automations\\google_oauth_calendar_lives.py.`)
    return
  }
  if (!acces) {
    log('agenda : jeton absent (credentials.local\\google-calendar-lives.local.json) : rien n\'est envoye')
    await carteCockpit(P.TACHE_AGENDA, "Lives dans l'agenda Google de Brice", 'en_retard',
      "Autorisation de l'agenda à donner une fois : lancer python D:\\6_Societe\\Pilotage\\Data-Performance\\automations\\google_oauth_calendar_lives.py et choisir le compte AOK.")
    return
  }
  const entetes = { Authorization: `Bearer ${acces}`, 'Content-Type': 'application/json' }
  let crees = 0, majs = 0, respectes = 0, erreurs = 0
  for (const { l, corps } of aEnvoyer) {
    try {
      let r = await fetch(`${AGENDA}?sendUpdates=none`, { method: 'POST', headers: entetes, body: JSON.stringify(corps) })
      if (r.status === 409) {
        // Deja cree : relu, puis mis a jour. Un evenement supprime par Brice (cancelled) n'est jamais recree.
        const g = await fetch(`${AGENDA}/${corps.id}`, { headers: entetes })
        const ev = await g.json().catch(() => ({}))
        if (ev.status === 'cancelled') { respectes++; etat.agenda[l.cle] = { empreinte: JSON.stringify(corps), debut: new Date(l.debut).toISOString() }; continue }
        r = await fetch(`${AGENDA}/${corps.id}?sendUpdates=none`, { method: 'PATCH', headers: entetes, body: JSON.stringify(corps) })
        if (r.ok) majs++
      } else if (r.ok) crees++
      if (!r.ok) { erreurs++; log(`agenda : ${l.cle} refuse (${r.status})`); continue }
      etat.agenda[l.cle] = { empreinte: JSON.stringify(corps), debut: new Date(l.debut).toISOString() }
    } catch (e) { erreurs++; log(`agenda : ${l.cle} : ${e.message}`) }
  }
  log(`agenda : ${crees} cree(s), ${majs} mis a jour, ${respectes} supprime(s) par Brice laisse(s), ${erreurs} erreur(s)`)
  const suivis = Object.keys(etat.agenda).length
  await carteCockpit(P.TACHE_AGENDA, "Lives dans l'agenda Google de Brice", erreurs ? 'en_retard' : 'ok',
    erreurs ? `${erreurs} live(s) non envoyé(s) à l'agenda au dernier passage (voir lives-programme.log)` : `${suivis} live(s) dans l'agenda, à jour`)
}

// ---------------------------------------------------------------------------------------------- commandes
async function tourner() {
  const verrou = `${DOSSIER}/.lives.lock`
  if (existsSync(verrou) && Date.now() - statSync(verrou).mtimeMs < 20 * MINUTE) { log('un passage tourne deja (verrou) : rien a faire'); return }
  closeSync(openSync(verrou, 'w'))
  try {
    log(`=== passage (${P.quandCourt(new Date(MAINTENANT).toISOString())})`)
    const cible = semaineCible(MAINTENANT)
    const jour = P.jourParis(MAINTENANT)
    const dimanche = new Date(`${jour}T12:00:00Z`).getUTCDay() === 0
    // (03/12, Brice) Le dimanche soir et le lundi, le flyer est relu : un flyer corrige (jours, horaires) est pris.
    const dejaLu = etat.programme[cible]
    const lundiMatin = new Date(`${jour}T12:00:00Z`).getUTCDay() === 1
    const relire = dejaLu && ((dimanche && P.heureParis(MAINTENANT) >= '18:00') || lundiMatin)
      && MAINTENANT - Date.parse(dejaLu.lu_le) >= 2 * 60 * MINUTE
    let lu = null
    if ((!dejaLu || relire) && (!dimanche || P.heureParis(MAINTENANT) >= '18:00')) {
      // Le programme arrive parfois le lundi midi (Brice, 15/11) : pas d'alerte « absent » avant le passage du lundi 15 h.
      const lundi = new Date(`${jour}T12:00:00Z`).getUTCDay() === 1
      lu = await programme({ alerteSiAbsent: !dimanche && P.heureParis(MAINTENANT) >= (lundi ? '14:55' : '07:00') }).catch(e => { log(`programme : ${e.message}`); return null })
    }
    const lives = await lireLives(MAINTENANT - 3 * JOUR, MAINTENANT + 8 * JOUR)
    const b = await passage(lives, MAINTENANT)
    log(`passage fait : ${b.liens.length} lien(s), ${b.replays.length} replay(s), ${b.doutes.length} doute(s)`)
    // (03/12) La validation et l'agenda relisent la base : le programme vient peut-etre d'etre ecrit.
    const apres = await lireLives(MAINTENANT - JOUR, MAINTENANT + 8 * JOUR)
    await controler(apres).catch(e => log(`controle : ${e.message}`))
    await synchroniserAgenda(apres).catch(e => log(`agenda : ${e.message}`))
    // (07/12) Le programme entier a l'equipe, une fois par flyer et par destinataire (un echec repart au passage suivant).
    if (lu) await alerterProgramme(lu).catch(e => log(`message du programme : ${e.message}`))
    else if (etat.programme[cible]) await rattraperEnvois(cible).catch(e => log(`message du programme : ${e.message}`))
    armer(lives, MAINTENANT, !etat.programme[cible] && (!dimanche || P.heureParis(MAINTENANT) >= '18:00'))
  } finally {
    sauverEtat()
    try { unlinkSync(verrou) } catch { /* deja retire */ }
  }
}

/** Simulation d'une semaine entiere : chaque passage prevu, a son heure, avec les vrais messages et les vraies lecons. */
async function rejouer() {
  if (!opt('lives-de')) throw new Error('rejouer : --lives-de <programme-AAAA-MM-JJ.json> (sortie de « programme --simulation »)')
  const lives = await lireLives(0, 8.64e15)
  if (!lives.length) throw new Error('aucun live dans le fichier')
  etat.alertes = {}
  const debuts = lives.map(l => Date.parse(l.debut))
  const premier = Math.min(...debuts) - 2 * 60 * MINUTE
  const fin = Math.max(...debuts) + 2 * JOUR
  log(`rejouer : ${lives.length} lives, du ${P.quandCourt(new Date(premier).toISOString())} au ${P.quandCourt(new Date(fin).toISOString())}`)
  const tous = messagesEntre('annonce,replay', premier, fin)
  const annonce = tous.filter(m => m.sujet === 'annonce')
  const jours = lives.map(l => P.jourParis(l.debut)).sort()
  const lecons = await lire(P.SQL_LECONS_REPLAY, jours[0], jours[jours.length - 1])
  log(`rejouer : ${tous.length} messages lus (Annonce et Replay), ${lecons.length} lecons de replay sur ces jours (etat d'aujourd'hui)`)
  let t = premier
  let n = 0
  for (;;) {
    const p = P.prochainPassage(lives, t)
    if (!p || Date.parse(p.quand) > fin) break
    t = Date.parse(p.quand)
    n++
    const b = await passage(lives, t, { messages: annonce, messagesReplay: tous, lecons })
    if (b.liens.length || b.replays.length || b.doutes.length) {
      console.log(`  -> ${P.quandCourt(new Date(t).toISOString())} : ${b.liens.length} lien(s), ${b.replays.length} replay(s), ${b.doutes.length} doute(s)`)
    }
  }
  log(`rejouer : ${n} passages`)
  console.log('\n  Bilan par live :')
  for (const l of lives.sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut))) {
    console.log(`  ${pad(P.quandCourt(l.debut), 16)} ${pad(l.animateur, 14)} ${pad(l.titre, 30)} lien : ${pad(l.lien ? new URL(l.lien).hostname : (l.horaire_a_definir ? 'sans heure' : 'aucun'), 18)} replay : ${l.replay ? (l.replay.startsWith('/') ? l.replay : new URL(l.replay).hostname) : 'aucun'}`)
  }
}

try {
  switch (COMMANDE) {
    case 'tourner': await tourner(); break
    case 'programme': {
      const res = await programme({ alerteSiAbsent: false })
      if (res) await alerterProgramme(res)
      sauverEtat()
      break
    }
    case 'renvoyer-programme': await renvoyerProgramme(); break
    case 'passage': {
      const lives = await lireLives(MAINTENANT - 3 * JOUR, MAINTENANT + 8 * JOUR)
      const b = await passage(lives, MAINTENANT)
      log(`passage : ${b.liens.length} lien(s), ${b.replays.length} replay(s), ${b.doutes.length} doute(s)`)
      armer(lives, MAINTENANT)
      sauverEtat()
      break
    }
    case 'controle': {
      // (03/12) La validation et l'agenda seuls, sans lire Telegram ni armer la tache.
      const apres = await lireLives(MAINTENANT - JOUR, MAINTENANT + 8 * JOUR)
      await controler(apres)
      if (!drapeau('sans-agenda')) await synchroniserAgenda(apres)
      sauverEtat()
      break
    }
    case 'fenetres': montrerFenetres(await lireLives(MAINTENANT - JOUR, MAINTENANT + 8 * JOUR), MAINTENANT); break
    case 'rejouer': await rejouer(); break
    default:
      console.log('Commandes : tourner [--armer], programme, passage, controle, fenetres, rejouer, renvoyer-programme (voir l en-tete du fichier).')
      process.exitCode = 2
  }
} catch (e) {
  log(`ARRET : ${e instanceof Error ? e.message : String(e)}`)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
