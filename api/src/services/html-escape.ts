/**
 * Escapes text before it is interpolated into an HTML e-mail body or attribute.
 *
 * Why: e-mails are sent from the Estagionauta domain, so any user-controlled value
 * (profile fields, messages, names chosen through the Rover) rendered as raw HTML
 * would let a user forge links, buttons or whole layouts under our sender.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
