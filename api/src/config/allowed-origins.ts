import { env } from './env.js';

/**
 * Exact list of browser origins allowed to call the API.
 *
 * Why: the previous rule accepted any `*.vercel.app` origin with credentials, and
 * anyone can deploy a Vercel app, so any third-party site could call the API from a
 * visitor's browser. Localhost is only allowed outside production. Vercel preview
 * URLs (or any other host) must now be listed explicitly in CORS_EXTRA_ORIGINS.
 *
 * Shared with the e-mail route so links placed in outgoing e-mails can only point
 * to the same origins the front end is served from.
 */
export const allowedOrigins = new Set<string>([
  'https://estagionauta.com.br',
  'https://www.estagionauta.com.br',
  ...(env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5173', 'http://localhost:8080', 'http://localhost:3000', 'http://localhost:3001']),
  ...(env.CORS_EXTRA_ORIGINS ?? []),
]);
