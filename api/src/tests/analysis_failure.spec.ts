import { vi, describe, it, expect, beforeEach } from 'vitest';
import app from '../app.js';
import { supabaseAdmin } from '../services/supabase.service.js';
import { analyzeResumeAI } from '../services/openai.service.js';

vi.mock('../config/env.js', () => ({
  env: {
    CLIENT_URL: 'http://localhost:5173',
    PORT: '3001',
    NODE_ENV: 'test',
    SUPABASE_URL: 'https://mock.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'mock-service-key',
    GEMINI_API_KEY: 'mock-gemini-key',
  },
}));

vi.mock('../services/supabase.service.js', () => ({
  supabaseAdmin: {
    from: vi.fn(),
    rpc: vi.fn(),
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'test-user-uuid', email: 'test@estagionauta.com.br' } },
        error: null,
      }),
    },
  },
}));

vi.mock('../services/openai.service.js', () => ({ analyzeResumeAI: vi.fn() }));

vi.mock('../services/crypto.service.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/crypto.service.js')>()),
  getUserDecryptedKeys: vi.fn().mockResolvedValue({}),
}));

const insert = vi.fn(() => ({
  select: () => ({ single: async () => ({ data: { id: 'analysis-id' }, error: null }) }),
}));

const analyze = (resumeText = 'x'.repeat(60)) =>
  app.request('/api/analysis/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
    body: JSON.stringify({ resumeText }),
  });

describe('POST /api/analysis/analyze', () => {
  beforeEach(() => {
    insert.mockClear();
    vi.mocked(supabaseAdmin.rpc).mockReset().mockResolvedValue({ data: true, error: null } as never);
    vi.mocked(supabaseAdmin.from).mockImplementation(
      () =>
        ({
          select: () => ({ eq: () => ({ single: async () => ({ data: { credits: 5 }, error: null }) }) }),
          insert,
        }) as never
    );
  });

  it('answers with an error, without charging or saving, when the AI fails', async () => {
    vi.mocked(analyzeResumeAI).mockRejectedValueOnce(new Error('provider down'));

    const res = await analyze();

    expect(res.status).toBe(503);
    expect(((await res.json()) as { error: string }).error).toContain('Nenhum crédito foi cobrado');
    expect(supabaseAdmin.rpc).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('refuses a PDF sent as base64 before calling the AI or charging', async () => {
    vi.mocked(analyzeResumeAI).mockClear();

    const res = await analyze(Buffer.from('%PDF-1.7 ' + 'x'.repeat(80)).toString('base64'));

    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain('Nenhum crédito foi cobrado');
    expect(analyzeResumeAI).not.toHaveBeenCalled();
    expect(supabaseAdmin.rpc).not.toHaveBeenCalled();
  });

  it('charges 3 credits and saves once when the AI answers', async () => {
    vi.mocked(analyzeResumeAI).mockResolvedValueOnce({ scoreGeral: 80 } as never);

    const res = await analyze();

    expect(res.status).toBe(200);
    expect(supabaseAdmin.rpc).toHaveBeenCalledWith('consume_credits', expect.objectContaining({ amount: 3 }));
    expect(insert).toHaveBeenCalledTimes(1);
  });
});
