// Verification locale des rappels avant le renouvellement du forfait 3 mois
// (Brice 24/11, go du 11/12). Fonctions PURES
// (src/lib/liveclub/rappels-renouvellement-pur.ts) et lecture des sources :
// aucune base, aucun appel Stripe ni Telegram.
// Lancement (Node 22, depuis apps/journal-d-etude) : node scripts/verifier-rappels-renouvellement.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  FENETRES_RAPPEL, REGLE_RAPPEL, REGLE_RETOUR, dateLimite, dateRappel, modeleRetourMembre, decisionRappel, joursAvantEcheance, modeleRappelRenouvellement, momentRappel,
} from '../src/lib/liveclub/rappels-renouvellement-pur.ts'

let n = 0
const bloc = (nom, f) => { f(); n++; console.log(`ok  ${nom}`) }
const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8')
const HORS_CLAVIER = new RegExp(`[${[0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2026, 0xa0, 0x202f].map(c => String.fromCharCode(c)).join('')}]`)
const MAINTENANT = Date.parse('2026-12-19T07:00:00Z')
const dansJours = (j) => new Date(MAINTENANT + j * 86_400_000).toISOString()
const ABO = { statut: 'active', arretPrevu: false, pauseActive: false }

bloc('jours avant l echeance', () => {
  assert.equal(joursAvantEcheance(null, MAINTENANT), null)
  assert.equal(joursAvantEcheance('pas une date', MAINTENANT), null)
  assert.equal(joursAvantEcheance(dansJours(35), MAINTENANT), 35)
  assert.equal(joursAvantEcheance(dansJours(34.2), MAINTENANT), 35)
})

bloc('fenetres : 35 a 32 jours (plus d un mois, L215-1), puis 7 a 1 jour', () => {
  assert.deepEqual(FENETRES_RAPPEL, { j35: { de: 35, a: 32 }, j7: { de: 7, a: 1 } })
  assert.equal(momentRappel(dansJours(36), MAINTENANT), null)
  assert.equal(momentRappel(dansJours(35), MAINTENANT), 'j35')
  assert.equal(momentRappel(dansJours(32), MAINTENANT), 'j35')
  assert.equal(momentRappel(dansJours(31), MAINTENANT), null)
  assert.equal(momentRappel(dansJours(29), MAINTENANT), null)
  assert.equal(momentRappel(dansJours(8), MAINTENANT), null)
  assert.equal(momentRappel(dansJours(7), MAINTENANT), 'j7')
  assert.equal(momentRappel(dansJours(1), MAINTENANT), 'j7')
  assert.equal(momentRappel(dansJours(0), MAINTENANT), null)
  assert.equal(momentRappel(dansJours(-3), MAINTENANT), null)
})

bloc('qui recoit : forfait 3 mois vivant seulement', () => {
  const fin = dansJours(35)
  assert.deepEqual(decisionRappel({ ...ABO, finPeriode: fin }, 'quarter', MAINTENANT), { issue: 'rappel', moment: 'j35' })
  assert.deepEqual(decisionRappel({ ...ABO, finPeriode: dansJours(7) }, 'quarter', MAINTENANT), { issue: 'rappel', moment: 'j7' })
  assert.deepEqual(decisionRappel({ ...ABO, finPeriode: fin }, 'month', MAINTENANT), { issue: 'pas_concerne' })
  assert.deepEqual(decisionRappel({ ...ABO, finPeriode: fin }, 'year', MAINTENANT), { issue: 'pas_concerne' })
  assert.deepEqual(decisionRappel({ ...ABO, finPeriode: fin }, null, MAINTENANT), { issue: 'forfait_inconnu' })
  assert.deepEqual(decisionRappel({ ...ABO, finPeriode: fin, arretPrevu: true }, 'quarter', MAINTENANT), { issue: 'pas_concerne' })
  assert.deepEqual(decisionRappel({ ...ABO, finPeriode: fin, pauseActive: true }, 'quarter', MAINTENANT), { issue: 'pas_concerne' })
  assert.deepEqual(decisionRappel({ ...ABO, finPeriode: fin, statut: 'past_due' }, 'quarter', MAINTENANT), { issue: 'pas_concerne' })
  assert.deepEqual(decisionRappel({ ...ABO, finPeriode: dansJours(20) }, 'quarter', MAINTENANT), { issue: 'hors_fenetre' })
})

bloc('date en clair, heure de Paris', () => {
  assert.equal(dateRappel('2027-01-23T06:00:00Z'), '23 janvier 2027')
  assert.equal(dateRappel('2027-01-22T23:30:00Z'), '23 janvier 2027')
})

bloc('textes : retour, avis, lien, tu et vous, clavier standard', () => {
  const url = 'https://exemple.test/portail'
  for (const canal of ['telegram', 'email']) {
    const a = modeleRappelRenouvellement('j35', '2027-01-23T06:00:00Z', url, canal)
    const b = modeleRappelRenouvellement('j7', '2027-01-23T06:00:00Z', url, canal)
    for (const m of [a, b]) {
      assert.equal(m.bouton.url, url)
      const tout = [m.sujet, ...m.paragraphes, m.bouton.texte].join('\n')
      assert.ok(!HORS_CLAVIER.test(tout), `caractere hors clavier dans ${canal}`)
      assert.match(tout, /23 janvier 2027/)
      assert.match(tout, /sans frais/)
      assert.doesNotMatch(tout, /€|EUR|\d+ ?euros/, 'aucun prix dans un rappel')
    }
    for (const m of [a, b]) {
      assert.match(m.paragraphes.join(' '), /le 22 janvier 2027 inclus/, 'date limite = la veille')
      assert.doesNotMatch(m.paragraphes.join(' '), /retiens|retenez/, 'avis dedie : pas de demande de retour')
    }
    const r = modeleRetourMembre(canal)
    assert.match(r.paragraphes.join(' '), canal === 'email' ? /Répondez/ : /Réponds/)
    assert.doesNotMatch(r.paragraphes.join(' '), /renouvel/, 'le retour ne parle pas du renouvellement')
    assert.ok(!HORS_CLAVIER.test([r.sujet, ...r.paragraphes].join('\n')))
  }
  assert.equal(dateLimite('2027-01-23T06:00:00Z'), '22 janvier 2027')
  assert.equal(REGLE_RETOUR, 'renouvellement_retour')
  assert.match(modeleRappelRenouvellement('j7', '2027-01-23', 'https://exemple.test', 'telegram').sujet, /ton forfait Live Club/)
})

bloc('cablage : interrupteur eteint par defaut, regles, synthese, cron', () => {
  assert.deepEqual(REGLE_RAPPEL, { j35: 'renouvellement_j35', j7: 'renouvellement_j7' })
  const config = lire('src/lib/liveclub/config.ts')
  assert.match(config, /export function rappelsRenouvellementActifs\(\): boolean \{\s*return process\.env\.LIVECLUB_RAPPELS_RENOUVELLEMENT\?\.trim\(\) === '1'\s*\}/)
  const passage = lire('src/lib/liveclub/passage.ts')
  assert.match(passage, /etape\('rappels_renouvellement', \(\) => tacheRappelsRenouvellement\(ctx, liste, parClient\)\)/)
  assert.match(passage, /const reel = rappelsRenouvellementActifs\(\)/)
  assert.match(passage, /resultat: 'simule', regle: REGLE_RAPPEL\[moment\]/)
  assert.match(passage, /renouvellements: \{ simules: 0,/)
  const emails = lire('src/lib/liveclub/emails.ts')
  assert.match(emails, /export function emailRappelRenouvellement\(/)
  assert.match(emails, /export function emailRetourMembre\(/)
  assert.match(passage, /\/\/ L'avis : TOUJOURS par email/)
})

console.log(`\n${n} blocs ok`)
