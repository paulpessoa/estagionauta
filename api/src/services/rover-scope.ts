export const ROVER_OUT_OF_SCOPE_REPLY =
  'Eu só ajudo com as ferramentas do Estagionauta: currículo, simulador de entrevistas, candidaturas, lembretes, agências, perfil e créditos. Quer fazer alguma dessas coisas?';

/**
 * The prompt alone does not hold the scope (users got code exercises solved). A reply
 * produced without any tool is only small talk or directions, so code blocks and long
 * texts there mean the model left the site's scope.
 */
export function keepRoverOnScope(reply: string, usedTool: boolean): string {
  if (usedTool) return reply;
  return reply.includes('```') || reply.length > 700 ? ROVER_OUT_OF_SCOPE_REPLY : reply;
}
