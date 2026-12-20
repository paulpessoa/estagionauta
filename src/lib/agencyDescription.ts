/**
 * Imported descriptions carry our verification notes ("Verificado em ...", map links).
 * Students only need the part that describes the agency; the stored text is untouched.
 */
export function publicAgencyDescription(description?: string | null): string {
  return (description ?? '').split(/\s*Verificado em \d/)[0].trim()
}
