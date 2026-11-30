import { prisma } from '@/lib/db'
import { FONCTION_PAR_OUTIL, type ExecuteurEspace } from '@/lib/agent-espace'

// (30/11/2026) L'EXECUTEUR DE L'AGENT ANIMATEUR SANS JETON DE LA PERSONNE (Telegram).
//
// Le webhook Telegram n'a pas le JWT du compte. Les fonctions espace_* sont
// appelees EN SON NOM : dans une transaction, les claims du JWT (sub = son
// user_id, role authenticated) puis `set local role authenticated`. La base
// voit exactement ce qu'elle verrait depuis son navigateur : auth.uid() = lui,
// role authenticated (aucun droit de plus), et les fonctions refusent d'elles-
// memes ce qui n'est pas a lui. Tout est LOCAL a la transaction : rien ne
// survit a l'appel.
//
// Liste fermee : seules les 6 fonctions des outils (FONCTION_PAR_OUTIL), avec
// des parametres nommes et types ici. p_apercu est TOUJOURS null : pas
// d'apercu « voir comme » depuis Telegram.

const TYPE_PARAMETRE: Record<string, string> = {
  p_mois: 'text',
  p_mois_nb: 'int',
  p_q: 'text',
}

const FONCTIONS = new Set(Object.values(FONCTION_PAR_OUTIL))
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function executeurServeur(userId: string): ExecuteurEspace {
  if (!UUID.test(userId)) throw new Error('executeurServeur : user_id invalide')
  const claims = JSON.stringify({ sub: userId, role: 'authenticated' })
  return async (fonction, args) => {
    if (!FONCTIONS.has(fonction)) return { data: null, erreur: 'Fonction hors de cet espace.' }
    const noms: string[] = []
    const valeurs: unknown[] = []
    for (const [nom, valeur] of Object.entries(args)) {
      if (nom === 'p_apercu') continue
      const type = TYPE_PARAMETRE[nom]
      if (!type) return { data: null, erreur: 'Paramètre hors de cet espace.' }
      valeurs.push(valeur ?? null)
      noms.push(`${nom} => $${valeurs.length}::${type}`)
    }
    noms.push('p_apercu => null::text')
    // fonction et noms viennent des listes fermees ci-dessus, jamais du modele : seules les valeurs sont des parametres.
    const sql = `select (public.${fonction}(${noms.join(', ')}))::text as r`
    try {
      const lignes = await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`select set_config('request.jwt.claims', $1, true)`, claims)
        await tx.$executeRawUnsafe(`set local role authenticated`)
        await tx.$executeRawUnsafe(`set local statement_timeout = '20s'`)
        return tx.$queryRawUnsafe<{ r: string | null }[]>(sql, ...valeurs)
      }, { timeout: 25_000 })
      const r = lignes[0]?.r
      return { data: r == null ? null : JSON.parse(r), erreur: null }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      // Le message d'une exception levee par la fonction (« Accès refusé ») est utile au modele ; le reste est coupe.
      const lu = /Accès refusé|Intervenant inconnu/.exec(message)?.[0] ?? 'lecture impossible'
      return { data: null, erreur: lu }
    }
  }
}
