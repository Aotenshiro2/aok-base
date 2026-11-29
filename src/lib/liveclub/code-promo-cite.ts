// Le code promo CITE par le membre (Brice, 29/11/2026) : la partie qui lit
// (rattachement, abonnements, code chez Stripe). La regle et les textes vivent
// dans code-promo-cite-pur.ts. Lecture seule : aucun geste Stripe ici, le
// membre paie lui-meme par le lien.

import { abonnementsDuPayeur, rattachementOuNull } from './actions-membre'
import { codesPromoActifs } from './stripe'
import { decisionCodeCite, normaliserCode, type AbonnementEnCours, type CodeLu } from './code-promo-cite-pur'
import { formaterDateFr, messageErreur, statutDonneDroit, type AbonnementResume } from './pur'

const PANNE_CODE = "Je n'arrive pas à vérifier ce code en ce moment. Réessaie dans un moment, ou appuie sur « Contacter l'équipe » : elle te répond ici."

export type ReponseCodeCite = { texte: string; veutHumain: boolean; panne: boolean }

function formuleDe(a: AbonnementResume): AbonnementEnCours['formule'] {
  const f = a.formule?.formule
  if (f === 'mensuel' || f === 'forfait_3_mois') return f
  if (a.periodicite === 'mois') return 'mensuel'
  if (a.periodicite === '3 mois') return 'forfait_3_mois'
  return 'autre'
}

/**
 * L'outil lien_avec_code_cite. L'identite vient du serveur (telegramId) ; le
 * code et l'offre viennent du modele, mais le code doit etre ecrit dans les
 * messages du membre (textesDuMembre), sinon rien n'est lu chez Stripe.
 * Compte non rattache : aucun abonnement connu, le lien se donne comme a un
 * nouveau membre. Ne jette pas.
 */
export async function lienAvecCodeCite(
  telegramId: number,
  input: unknown,
  { textesDuMembre }: { textesDuMembre: readonly string[] },
): Promise<ReponseCodeCite> {
  const brut = (input ?? {}) as { code?: unknown; offre?: unknown }
  const maintenantMs = Date.now()
  const code = normaliserCode(brut.code)

  // Code illisible ou pas ecrit par le membre : la regle repond sans rien lire.
  const sansLecture = decisionCodeCite({ code: brut.code, offre: brut.offre, textesDuMembre, codes: [], abonnements: [], maintenantMs })
  if (!sansLecture.ok && (sansLecture.motif === 'code_illisible' || sansLecture.motif === 'offre_invalide' || sansLecture.motif === 'offre_finie')) {
    return { texte: sansLecture.texte, veutHumain: false, panne: false }
  }

  let abonnements: AbonnementEnCours[] = []
  const r = await rattachementOuNull(telegramId)
  if (r === 'illisible') return { texte: PANNE_CODE, veutHumain: false, panne: true }
  try {
    if (r) {
      abonnements = (await abonnementsDuPayeur(r))
        .filter(a => statutDonneDroit(a.statut))
        .map(a => ({ formule: formuleDe(a), arretPrevu: a.arretPrevu, finTexte: a.finPeriode ? formaterDateFr(a.finPeriode) : null }))
    }
  } catch (err) {
    console.warn(`[liveclub/bot] abonnements illisibles (code cite) pour u${telegramId} : ${messageErreur(err)}`)
    return { texte: PANNE_CODE, veutHumain: false, panne: true }
  }

  let codes: CodeLu[] = []
  try {
    codes = code ? await codesPromoActifs(code) : []
  } catch (err) {
    console.warn(`[liveclub/bot] code promo illisible chez Stripe pour u${telegramId} : ${messageErreur(err)}`)
    return { texte: PANNE_CODE, veutHumain: false, panne: true }
  }

  const d = decisionCodeCite({ code: brut.code, offre: brut.offre, textesDuMembre, codes, abonnements, maintenantMs })
  if (d.ok) console.info(`[liveclub/bot] lien avec code cite pour u${telegramId} : offre ${d.offre}`)
  return { texte: d.texte, veutHumain: !d.ok && d.equipe === true, panne: false }
}
