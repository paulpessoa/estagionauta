import { vi, describe, it, expect } from 'vitest';
import app from '../app.js';

// Production-like env: localhost must be refused, only exact allow-listed origins pass.
vi.mock('../config/env.js', () => {
  return {
    env: {
      CLIENT_URL: 'https://estagionauta.com.br',
      PORT: '3001',
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://mock.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'mock-service-key',
      GEMINI_API_KEY: 'mock-gemini-key',
      CORS_EXTRA_ORIGINS: ['https://estagionauta-preview.vercel.app'],
    }
  };
});

vi.mock('../services/supabase.service.js', () => ({ supabaseAdmin: { from: vi.fn(), rpc: vi.fn(), auth: { getUser: vi.fn() } } }));

/** Sends a CORS preflight and returns the Access-Control-Allow-Origin the API answered with. */
async function allowedOriginFor(origin: string) {
  const res = await app.request('/api/health', {
    method: 'OPTIONS',
    headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' },
  });
  return res.headers.get('access-control-allow-origin');
}

describe('CORS allow-list', () => {
  it('allows the production site and explicitly configured extra origins', async () => {
    expect(await allowedOriginFor('https://estagionauta.com.br')).toBe('https://estagionauta.com.br');
    expect(await allowedOriginFor('https://estagionauta-preview.vercel.app')).toBe('https://estagionauta-preview.vercel.app');
  });

  it('does not reflect arbitrary vercel.app origins or localhost in production', async () => {
    expect(await allowedOriginFor('https://attacker.vercel.app')).toBe('https://estagionauta.com.br');
    expect(await allowedOriginFor('http://localhost:5173')).toBe('https://estagionauta.com.br');
  });
});
