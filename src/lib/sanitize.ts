import DOMPurify from 'isomorphic-dompurify'

/**
 * Nettoie le HTML d'une note avant rendu (dangerouslySetInnerHTML). Audit du
 * 07/12/2026, P11 : le contenu d'une note peut entrer sans passer par le Carnet
 * (import Notion, API Bearer, MCP). Même liste que `src/lib/sanitize.ts` du
 * Carnet, pour que le Journal n'affiche rien que le Carnet n'afficherait pas.
 */
export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      // Text formatting
      'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
      // Headers
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      // Lists
      'ul', 'ol', 'li',
      // Media
      'img', 'a',
      // Blocks
      'blockquote', 'code', 'pre',
      // Containers
      'div', 'span',
    ],
    ALLOWED_ATTR: [
      'href', 'src', 'alt', 'title', 'class',
      'target', 'rel',
    ],
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: ['target'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input'],
    FORBID_ATTR: ['onerror', 'onclick', 'onload', 'onmouseover', 'onfocus', 'onblur'],
  })
}
