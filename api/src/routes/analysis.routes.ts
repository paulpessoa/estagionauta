import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { authMiddleware, type Env } from '../middleware/auth.middleware.js';
import { supabaseAdmin } from '../services/supabase.service.js';
import { analyzeResumeAI, type AnalysisOutput, generateRecessoCommentAI } from '../services/openai.service.js';
import { getUserDecryptedKeys } from '../services/crypto.service.js';
import { chargeCreditsAfterSuccess } from '../services/credits.service.js';

const app = new Hono<Env>();

const analyzeSchema = z.object({
  resumeText: z.string().min(50, 'O currículo deve ter pelo menos 50 caracteres'),
  jobDescription: z.string().optional(),
  currentSituation: z.string().optional(),
  mentorshipQuestions: z.string().optional(),
});

// POST /api/analysis/analyze - Analyze resume using AI
app.post('/analyze', authMiddleware, zValidator('json', analyzeSchema), async (c) => {
  const user = c.get('user');
  const { resumeText, jobDescription, currentSituation, mentorshipQuestions } = c.req.valid('json');

  // Versões antigas do site mandavam o PDF em base64, que a IA não lê: recusa antes de cobrar
  if (/^(JVBERi0|%PDF-)/.test(resumeText.trimStart())) {
    return c.json({ error: 'Atualize a página e envie o currículo de novo. Nenhum crédito foi cobrado.' }, 400);
  }

  try {
    // 0. Fetch custom keys
    const keys = await getUserDecryptedKeys(user.id);
    const hasGeminiKey = !!keys.geminiKey;

    // 1. Check user credits balance
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('user_profiles')
      .select('credits, full_name, course, university')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      console.error('Profile fetch error:', profileError);
      return c.json({ error: 'Erro ao verificar créditos do usuário' }, 500);
    }

    if (!hasGeminiKey && profile.credits < 3) {
      return c.json(
        {
          error: 'Créditos insuficientes',
          requiredCredits: 3,
          availableCredits: profile.credits,
          message: 'Você precisa de 3 créditos para realizar uma análise de currículo.',
        },
        402
      );
    }

    // 2. Request the analysis. A failed call ends here: no charge and nothing saved.
    let analysisResult: AnalysisOutput;

    try {
      analysisResult = await analyzeResumeAI({
        resumeText,
        jobDescription,
        currentSituation,
        mentorshipQuestions,
      }, hasGeminiKey ? { apiKey: keys.geminiKey, provider: 'gemini' } : undefined);
    } catch (aiErr) {
      console.error('Resume analysis AI call failed:', aiErr);
      return c.json(
        { error: 'Não conseguimos analisar seu currículo agora. Nenhum crédito foi cobrado. Tente de novo em alguns minutos.' },
        503
      );
    }

    // 3. Charge only now that the analysis exists
    let creditsUsed = 0;
    if (!hasGeminiKey) {
      const charged = await chargeCreditsAfterSuccess(user.id, 3, 'Análise de currículo com IA');
      if (!charged) {
        return c.json({ error: 'Créditos insuficientes', requiredCredits: 3 }, 402);
      }
      creditsUsed = 3;
    }

    const email = user.email || '';
    const name = profile.full_name || user.user_metadata?.full_name || email;
    const course = profile.course || null;
    const university = profile.university || null;

    // 4. Save analysis results to database
    const { data: insertData, error: saveError } = await supabaseAdmin
      .from('curriculum_analysis')
      .insert({
        user_id: user.id,
        name,
        email,
        course,
        university,
        analysis_data: analysisResult,
        status: 'completed',
        used_fallback: false,
        credits_used: creditsUsed,
      })
      .select('id')
      .single();

    if (saveError) {
      console.error('Error saving curriculum analysis:', saveError);
    }

    return c.json({
      success: true,
      analysisId: insertData?.id,
      analysis: analysisResult,
      usedFallback: false,
      creditsUsed,
      remainingCredits: profile.credits - creditsUsed,
    });
  } catch (err) {
    console.error('Analysis error:', err);
    return c.json({ error: 'Erro interno do servidor ao analisar currículo' }, 500);
  }
});

// GET /api/analysis/history - Fetch analysis history
app.get('/history', authMiddleware, async (c) => {
  const user = c.get('user');

  try {
    const { data: history, error } = await supabaseAdmin
      .from('curriculum_analysis')
      .select('id, created_at, job_description, used_fallback, credits_used, analysis_result')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('History fetch error:', error);
      return c.json({ error: 'Erro ao carregar histórico de análises' }, 500);
    }

    return c.json(history ?? []);
  } catch (err) {
    console.error('History route error:', err);
    return c.json({ error: 'Erro interno do servidor' }, 500);
  }
});

// GET /api/analysis/:id - Get specific analysis details
app.get('/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  try {
    const { data: analysis, error } = await supabaseAdmin
      .from('curriculum_analysis')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (error || !analysis) {
      console.error('Analysis details fetch error:', error);
      return c.json({ error: 'Análise não encontrada ou acesso não autorizado' }, 404);
    }

    return c.json(analysis);
  } catch (err) {
    console.error('Details route error:', err);
    return c.json({ error: 'Erro interno do servidor' }, 500);
  }
});

// DELETE /api/analysis/:id - Delete specific analysis
app.delete('/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  try {
    const { error } = await supabaseAdmin
      .from('curriculum_analysis')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      console.error('Analysis deletion error:', error);
      return c.json({ error: 'Erro ao excluir a análise ou permissão negada' }, 500);
    }

    return c.json({ success: true, message: 'Análise excluída com sucesso' });
  } catch (err) {
    console.error('Delete route error:', err);
    return c.json({ error: 'Erro interno do servidor ao excluir análise' }, 500);
  }
});

const recessoCommentSchema = z.object({
  startDate: z.string(),
  endDate: z.string().optional().nullable(),
  salario: z.string(),
  horasDiarias: z.string(),
  diasSemana: z.string(),
  diasRecesso: z.number(),
  valorRecesso: z.number(),
});

// POST /api/analysis/recesso-comment - Generate AI comment for recess calculation (consumes 1 credit)
app.post('/recesso-comment', authMiddleware, zValidator('json', recessoCommentSchema), async (c) => {
  const user = c.get('user');
  const { startDate, endDate, salario, horasDiarias, diasSemana, diasRecesso, valorRecesso } = c.req.valid('json');

  try {
    // 0. Fetch custom keys
    const keys = await getUserDecryptedKeys(user.id);
    const hasGeminiKey = !!keys.geminiKey;

    // 1. Check user credits balance
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('user_profiles')
      .select('credits')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      console.error('Profile fetch error:', profileError);
      return c.json({ error: 'Erro ao verificar créditos do usuário' }, 500);
    }

    if (!hasGeminiKey && profile.credits < 1) {
      return c.json(
        {
          error: 'Créditos insuficientes',
          requiredCredits: 1,
          availableCredits: profile.credits,
          message: 'Você precisa de pelo menos 1 crédito para gerar o comentário da IA.',
        },
        402
      );
    }

    // 2. Generate AI comment using Gemini (a failure throws before any charge)
    const comment = await generateRecessoCommentAI({
      startDate,
      endDate: endDate || undefined,
      salario,
      horasDiarias,
      diasSemana,
      diasRecesso,
      valorRecesso,
    }, hasGeminiKey ? { apiKey: keys.geminiKey, provider: 'gemini' } : undefined);

    // 3. Charge 1 credit only now that the comment exists
    let creditsUsed = 0;
    if (!hasGeminiKey) {
      const charged = await chargeCreditsAfterSuccess(user.id, 1, 'Comentário da IA na calculadora de recesso');
      if (!charged) {
        return c.json({ error: 'Créditos insuficientes', requiredCredits: 1 }, 402);
      }
      creditsUsed = 1;
    }

    return c.json({
      success: true,
      comment,
      creditsUsed,
      remainingCredits: profile.credits - creditsUsed,
    });
  } catch (err: any) {
    console.error('Recesso comment error:', err);
    return c.json({ error: err.message || 'Erro interno ao gerar comentário da IA' }, 500);
  }
});

export default app;
