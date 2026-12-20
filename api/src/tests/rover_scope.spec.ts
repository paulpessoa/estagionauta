import { describe, expect, it } from 'vitest';
import { keepRoverOnScope, ROVER_OUT_OF_SCOPE_REPLY } from '../services/rover-scope.js';

describe('keepRoverOnScope', () => {
  it('replaces code written without any tool', () => {
    expect(keepRoverOnScope('```js\nconst a = 1;\n```', false)).toBe(ROVER_OUT_OF_SCOPE_REPLY);
  });

  it('replaces long free text written without any tool', () => {
    expect(keepRoverOnScope('a'.repeat(701), false)).toBe(ROVER_OUT_OF_SCOPE_REPLY);
  });

  it('keeps short directions and any reply backed by a tool', () => {
    expect(keepRoverOnScope('Você edita isso em /perfil.', false)).toBe('Você edita isso em /perfil.');
    expect(keepRoverOnScope('a'.repeat(2000), true)).toHaveLength(2000);
  });
});
