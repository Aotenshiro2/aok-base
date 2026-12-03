// Double-clic sur une note de la carte (choix de Brice, page d'options du
// 03/12/2026) : la note s'ouvre en panneau à droite, la carte reste derrière ;
// Echap referme. Le panneau charge le poste de travail de la note tel quel
// (/notes/<id>), dans un cadre : la page note ne change pas. Echap pressé DANS
// le cadre remonte à la carte par un message (même origine seulement).
// Module PUR : scripts/verifier-panneau-note.mjs.

export const MESSAGE_FERMER = 'aok-panneau-fermer'

export const urlPanneau = (noteId: string) => `/notes/${encodeURIComponent(noteId)}?panneau=1`
export const urlPleinEcran = (noteId: string) => `/notes/${encodeURIComponent(noteId)}`

/** Un message reçu par la carte ferme le panneau s'il vient de la même origine et porte le bon type. */
export function demandeFermeture(origine: string, attendue: string, data: unknown): boolean {
  return origine === attendue && !!data && typeof data === 'object' && (data as { type?: unknown }).type === MESSAGE_FERMER
}

/** Echap ne ferme pas quand on écrit (champ, zone de texte, contenu éditable) ou qu'un autre geste l'a déjà pris. */
export function echapFerme(e: { key: string; defaultPrevented: boolean; cible: { tag: string; editable: boolean } | null }): boolean {
  if (e.key !== 'Escape' || e.defaultPrevented) return false
  if (!e.cible) return true
  return !(e.cible.tag === 'INPUT' || e.cible.tag === 'TEXTAREA' || e.cible.tag === 'SELECT' || e.cible.editable)
}

export const cibleDe = (t: EventTarget | null) =>
  t && typeof (t as HTMLElement).tagName === 'string'
    ? { tag: (t as HTMLElement).tagName, editable: !!(t as HTMLElement).isContentEditable }
    : null
