// LA CONNAISSANCE DES FORFAITS DE L'AGENT DES MEMBRES DU LIVE CLUB (Black
// Friday 2026, decisions de Brice du 22 au 26/11). Lit seulement les fichiers :
// docs/connaissances (live-club, dix-pour-cent-club), connaissances.generated.ts,
// prompt-membre.ts, politique-information.ts. Aucune base, aucun reseau.
//   node scripts/verifier-connaissance-forfaits.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

let n = 0
const bloc = async (nom, f) => { await f(); n++; console.log(`ok  ${nom}`) }
const lire = chemin => readFileSync(new URL(chemin, import.meta.url), 'utf8')

await bloc('connaissance des forfaits de l agent (07/12) : 3 mois a 267 € sur le site de Melanie, achats a 239/249 € gardes a leur prix, 6 mois sans prix, mensuel a 99 €, aucun lien de paiement', () => {
  const md = lire('../docs/connaissances/live-club.md')
  const gen = lire('../src/lib/connaissances.generated.ts')
  const prompt = lire('../src/lib/liveclub/prompt-membre.ts')
  for (const [nom, x] of [['md', md], ['generated', gen], ['prompt', prompt]]) {
    assert.doesNotMatch(x, /444 ?€|498 ?€|534 ?€|297 ?€|aFadR80Si4Vc1jf4SKbsc08|5kQcN444ubjAaTP2KCbsc09|7sYcN4eJ8cnEfa5ad4bsc0e|9B68wO9oOgDU2njgBsbsc0g|7sYcN4e|9B68wO9|83 € par mois|74 € par mois/, nom)
    assert.doesNotMatch(x, /6 mois (à|a) \d|6 mois : \d|six mois (à|a) \d/i, nom)
    // (07/12) 249 € ne se dit que pour un membre qui l'a deja paye ou qui l'a vu sur le site de Melanie : jamais propose.
    for (const ligne of x.split('\n').filter(l => /249 ?€/.test(l))) {
      assert.ok(/rien à corriger|site de Mélanie/.test(ligne), `${nom} : 249 € hors contexte`)
    }
    assert.doesNotMatch(x, /aoknowledge\.com\/black-friday|buy\.stripe\.com\/00w00i6cC4Vc3rnetkbsc0d/, `${nom} : aucun lien du forfait`)
    assert.doesNotMatch(x, /ne peut pas encore s'acheter|la formule de 3 mois arrive bientôt/, `${nom} : phrases du 05/12 perimees`)
  }
  for (const x of [md, gen]) {
    assert.ok(x.includes('239 €') && x.includes('267 €'))
    assert.ok(x.includes('à 267 € les 3 mois'), 'le prix du forfait')
    assert.ok(x.includes("Où il s'achète : sur le site de Mélanie, https://melaniechart.com"), 'le site de Melanie')
    assert.ok(x.includes('Tu ne donnes toi-même aucun lien de paiement pour le forfait'), 'aucun lien du bot')
    assert.ok(x.includes("l'agent du Live Club le fait lui-même (proposer_changement_formule)") && x.includes('démarre à la fin du mois déjà payé, sans double paiement'), 'le bot passe le mensuel au 3 mois')
    assert.ok(x.includes("il n'y a rien à corriger. Il garde ce qu'il a acheté, renouvelé à son prix"), '239/249 hors dates : rien a corriger')
    assert.ok(x.includes('tu ne le lui présentes pas comme une anomalie'))
    assert.ok(x.includes('tu restes diplomate et tu ne contestes pas. Tu ne lui envoies aucun lien : tu lui dis de se reconnecter sur le site de Mélanie'), '249 vu sur le site : diplomate, sans lien')
    assert.ok(x.includes("Ce n'est ni une promotion officielle ni un code promo, donc tu ne l'appliques pas toi-même."))
    assert.ok(x.includes('5 semaines avant') && x.includes('1 semaine avant'))
    assert.ok(x.includes('se renouvelle à 239 €'), 'achat a 239 : renouvellement a 239')
    assert.doesNotMatch(x, /239 €[^.;]*se renouvelle à 267/, 'jamais 239 renouvele a 267')
    assert.doesNotMatch(x, /à l'achat comme au renouvellement/)
    assert.ok(x.includes("Le forfait de 6 mois n'est pas mis en avant"))
    assert.ok(x.includes('ni réduction en plus ni code promo'))
  }
  // Mensuel a 99 EUR (Brice, 26/11) dans tout ce que l'agent du bot lit ; plus aucun 139.
  const dix = lire('../docs/connaissances/dix-pour-cent-club.md')
  const politique = lire('../src/lib/politique-information.ts')
  for (const [nom, x] of [['md', md], ['generated', gen], ['prompt', prompt], ['dix', dix], ['politique', politique]]) {
    assert.doesNotMatch(x, /139/, nom)
    assert.doesNotMatch(x, /premium futur|futur premium/i, nom)
  }
  assert.ok(md.includes('- 99 € par mois, sans engagement'))
  assert.match(politique, /texteLiveClub: "Le prix du mensuel est de 99 euros par mois/)
  assert.match(prompt, /Le forfait de 6 mois n'est pas mis en avant : tu n'en parles pas de toi-même et, s'il le demande, tu ne donnes ni prix ni lien/)
  // (07/12) Les consignes de l'agent ne contredisent pas la fiche.
  assert.match(prompt, /Le forfait de 3 mois du Live Club \(267 €\)/)
  assert.match(prompt, /sans donner toi-même de lien de paiement\. Un membre au mois qui veut le forfait : proposer_changement_formule, pas le site\./)
  assert.match(prompt, /tu ne lui envoies aucun lien et tu lui dis de se reconnecter sur le site de Mélanie pour retrouver ce lien/)
  assert.doesNotMatch(prompt, /prix avec ses dates, liens/)
})


console.log(`\n${n} blocs ok`)
process.exit(0)
