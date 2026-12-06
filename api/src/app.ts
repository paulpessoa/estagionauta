import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { structuredLogger } from './middleware/structuredLogger.middleware.js';
import { rateLimiter } from './middleware/rateLimit.middleware.js';
import { env } from './config/env.js';
import stripeRoutes from './routes/stripe.routes.js';
import creditsRoutes from './routes/credits.routes.js';
import analysisRoutes from './routes/analysis.routes.js';
import emailRoutes from './routes/email.routes.js';
import kanbanRoutes from './routes/kanban.routes.js';
import generatorRoutes from './routes/generator.routes.js';
import simulatorRoutes from './routes/simulator.routes.js';
import adminRoutes from './routes/admin.routes.js';
import userRoutes from './routes/user.routes.js';
import roverRoutes from './routes/rover.routes.js';
import referralRoutes from './routes/referral.routes.js';
import rewardsRoutes from './routes/rewards.routes.js';
import agenciesRoutes from './routes/agencies.routes.js';

const app = new Hono();

// Define rate limit rules
const rateLimitRules = {
  '/api/email/send': { windowMs: 10 * 60 * 1000, max: 5 }, // 5 emails per 10 mins
  '/api/analysis/analyze': { windowMs: 10 * 60 * 1000, max: 5 }, // 5 analyses per 10 mins
  '/api/simulator/start': { windowMs: 10 * 60 * 1000, max: 5 }, // 5 simulations per 10 mins
  default: { windowMs: 60 * 1000, max: 100 }, // default 100 req/min
};

app.use('*', structuredLogger());
app.use('/api/*', rateLimiter(rateLimitRules));


/**
 * Exact list of browser origins allowed to call the API.
 *
 * Why: the previous rule accepted any `*.vercel.app` origin with credentials, and
 * anyone can deploy a Vercel app, so any third-party site could call the API from a
 * visitor's browser. Localhost is only allowed outside production. Vercel preview
 * URLs (or any other host) must now be listed explicitly in CORS_EXTRA_ORIGINS.
 */
const allowedOrigins = new Set<string>([
  'https://estagionauta.com.br',
  'https://www.estagionauta.com.br',
  ...(env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5173', 'http://localhost:8080', 'http://localhost:3000', 'http://localhost:3001']),
  ...(env.CORS_EXTRA_ORIGINS ?? []),
]);

// Configure CORS
app.use(
  '/api/*',
  cors({
    origin: (origin) => {
      if (origin && allowedOrigins.has(origin)) {
        return origin;
      }
      return 'https://estagionauta.com.br';
    },
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    exposeHeaders: ['Content-Length'],
    maxAge: 600,
    credentials: true,
  })
);

// Health check
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Register routes
app.route('/api/stripe', stripeRoutes);
app.route('/api/credits', creditsRoutes);
app.route('/api/analysis', analysisRoutes);
app.route('/api/email', emailRoutes);
app.route('/api/kanban', kanbanRoutes);
app.route('/api/generator', generatorRoutes);
app.route('/api/simulator', simulatorRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/user', userRoutes);
app.route('/api/rover', roverRoutes);
app.route('/api/referral', referralRoutes);
app.route('/api/rewards', rewardsRoutes);
app.route('/api/agencies', agenciesRoutes);

export default app;

