import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { supabaseAdmin } from '../services/supabase.service.js';
import { escapeHtml } from '../services/html-escape.js';
import emailRoutes, { emailSchema, generateEmailHTML, DAILY_SHARE_LIMIT } from '../routes/email.routes.js';
import { runInviteFriend, DAILY_INVITE_LIMIT } from '../tools/invite_friend.js';

// Production-like env with a fake Brevo key so the routes reach the HTML/cap logic.
// fetch is stubbed in every test: nothing here may reach Brevo.
vi.mock('../config/env.js', () => ({
  env: {
    NODE_ENV: 'production',
    CLIENT_URL: 'https://estagionauta.com.br',
    BREVO_API_KEY: 'fake-brevo-key',
    BREVO_SENDER_EMAIL: 'contato@estagionauta.com.br',
    CORS_EXTRA_ORIGINS: [],
  },
}));

vi.mock('../services/supabase.service.js', () => ({
  supabaseAdmin: { from: vi.fn(), rpc: vi.fn(), auth: { getUser: vi.fn() } },
}));

const USER_ID = '11111111-1111-4111-8111-111111111111';

/** A thenable query builder: every chained call returns itself and awaiting it yields `result`. */
function chain(result: unknown) {
  const builder: any = {};
  for (const m of ['select', 'eq', 'gte', 'in', 'order', 'limit', 'insert']) {
    builder[m] = vi.fn(() => builder);
  }
  builder.single = vi.fn(() => Promise.resolve(result));
  builder.maybeSingle = vi.fn(() => Promise.resolve(result));
  builder.then = (resolve: (v: unknown) => void, reject: (e: unknown) => void) =>
    Promise.resolve(result).then(resolve, reject);
  return builder;
}

const validBody = () => ({
  toEmails: ['rh@empresa.com'],
  subject: 'Meu currículo',
  message: 'Olá, segue meu currículo.',
  profile: { id: USER_ID, full_name: 'Ana Souza', course: null, university: null, bio: null, phone: null, linkedin_url: null, curriculo_slug: 'abc' },
  curriculumUrl: 'https://estagionauta.com.br/analise/abc',
});

const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ messageId: 'm1' }), text: async () => '' });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('escapeHtml', () => {
  it('escapes the five HTML-significant characters', () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
    expect(escapeHtml(null)).toBe('');
  });
});

describe('curriculum share e-mail HTML', () => {
  it('renders user-controlled values as text, never as markup', () => {
    const html = generateEmailHTML(
      { full_name: '<img src=x onerror=alert(1)>', course: '<b>c</b>', university: 'U', bio: '<script>x</script>', phone: '"><a>', linkedin_url: 'https://linkedin.com/in/a?x="><b>' },
      '<a href="https://phish.example">Clique</a>',
      'https://estagionauta.com.br/analise/abc',
      { full_name: '<h1>Fake</h1>', email: 'a@b.com' },
    );
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<a href="https://phish.example">');
    expect(html).not.toContain('<h1>Fake</h1>');
    expect(html).toContain('&lt;a href=&quot;https://phish.example&quot;&gt;Clique&lt;/a&gt;');
  });
});

describe('curriculum share schema', () => {
  it('accepts the payload the front end sends', () => {
    expect(emailSchema.safeParse(validBody()).success).toBe(true);
  });

  it('rejects links outside our origins or outside /analise/', () => {
    expect(emailSchema.safeParse({ ...validBody(), curriculumUrl: 'https://phish.example/analise/abc' }).success).toBe(false);
    expect(emailSchema.safeParse({ ...validBody(), curriculumUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(emailSchema.safeParse({ ...validBody(), curriculumUrl: 'https://estagionauta.com.br/login' }).success).toBe(false);
    // localhost is a dev origin only; this suite runs with a production env
    expect(emailSchema.safeParse({ ...validBody(), curriculumUrl: 'http://localhost:5173/analise/abc' }).success).toBe(false);
  });

  it('rejects non-http LinkedIn links and oversized text', () => {
    const body = validBody();
    expect(emailSchema.safeParse({ ...body, profile: { ...body.profile, linkedin_url: 'javascript:alert(1)' } }).success).toBe(false);
    expect(emailSchema.safeParse({ ...body, subject: 'x'.repeat(201) }).success).toBe(false);
    expect(emailSchema.safeParse({ ...body, message: 'x'.repeat(5001) }).success).toBe(false);
  });
});

describe('POST /send daily cap', () => {
  function mockDb(sentToday: number) {
    vi.mocked(supabaseAdmin.auth.getUser).mockResolvedValue({ data: { user: { id: USER_ID } }, error: null } as any);
    vi.mocked(supabaseAdmin.from).mockImplementation((table: string) => {
      if (table === 'user_profiles') return chain({ data: { full_name: 'Ana', email: 'ana@x.com' }, error: null });
      if (table === 'email_logs') return chain({ count: sentToday, error: null });
      return chain({ data: null, error: null });
    });
  }

  const send = () =>
    emailRoutes.request('/send', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody()),
    });

  it('refuses with 429 once the user reached the daily limit, without calling Brevo', async () => {
    mockDb(DAILY_SHARE_LIMIT);
    const res = await send();
    expect(res.status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends while under the limit', async () => {
    mockDb(0);
    const res = await send();
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('lets only one of two parallel sends through, so both cannot pass the same count', async () => {
    mockDb(0);
    fetchMock.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 20));
      return { ok: true, json: async () => ({ messageId: 'm1' }) };
    });
    const statuses = (await Promise.all([send(), send()])).map((r) => r.status).sort();
    expect(statuses).toEqual([200, 429]);
  });
});

describe('invite_friend tool', () => {
  function mockDb(invitesToday: number) {
    vi.mocked(supabaseAdmin.from).mockImplementation((table: string) => {
      if (table === 'user_profiles') {
        const b = chain({ data: null, error: null });
        b.single = vi.fn(() => Promise.resolve({ data: { full_name: '<b>Ref</b>', email: 'ref@x.com', referral_code: 'CODE' }, error: null }));
        return b;
      }
      if (table === 'referral_invites') {
        const b = chain({ count: invitesToday, error: null });
        b.maybeSingle = vi.fn(() => Promise.resolve({ data: null }));
        b.insert = vi.fn(() => Promise.resolve({ error: null }));
        return b;
      }
      return chain({ error: null });
    });
  }

  it('stops at the daily invite limit before inserting or e-mailing', async () => {
    mockDb(DAILY_INVITE_LIMIT);
    const result: any = await runInviteFriend(USER_ID, { name: 'Bob', email: 'bob@test.com' });
    expect(result.error).toContain('limite');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a second invite while the first one is still running', async () => {
    mockDb(0);
    fetchMock.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 20));
      return { ok: true, json: async () => ({ messageId: 'm1' }), text: async () => '' };
    });
    const results: any[] = await Promise.all([
      runInviteFriend(USER_ID, { name: 'A', email: 'a@test.com' }),
      runInviteFriend(USER_ID, { name: 'B', email: 'b@test.com' }),
    ]);
    expect(results.filter((r) => r.success)).toHaveLength(1);
    expect(results.filter((r) => r.error)).toHaveLength(1);
  });

  it('escapes the invitee and referrer names in the e-mail HTML', async () => {
    mockDb(0);
    const result: any = await runInviteFriend(USER_ID, { name: '<a href="https://phish.example">x</a>', email: 'bob@test.com' });
    expect(result.success).toBe(true);
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.htmlContent).not.toContain('<a href="https://phish.example">');
    expect(payload.htmlContent).not.toContain('<b>Ref</b>');
    expect(payload.htmlContent).toContain('&lt;b&gt;Ref&lt;/b&gt;');
  });
});
