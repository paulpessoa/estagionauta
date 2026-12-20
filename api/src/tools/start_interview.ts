import { supabaseAdmin } from '../services/supabase.service.js';
import { generateNextInterviewQuestionAI } from '../services/openai.service.js';
import { chargeCreditsAfterSuccess } from '../services/credits.service.js';
import { env } from '../config/env.js';
import type { SimulatorMessage } from '../../../shared/types/index.js';

export const startInterviewDefinition = {
  type: 'function' as const,
  function: {
    name: 'start_interview',
    description: 'Inicia uma nova simulação de entrevista de emprego por IA. Isso consome 1 crédito do usuário e retorna o link direto para a sessão do simulador de entrevistas com a primeira pergunta do entrevistador já gerada.',
    parameters: {
      type: 'object',
      properties: {
        jobTitle: { 
          type: 'string', 
          description: 'O cargo ou título da vaga para a simulação (ex: "Desenvolvedor Node.js Júnior", "Estagiário de Administração").' 
        },
        jobDescription: { 
          type: 'string', 
          description: 'Requisitos da vaga ou descrição das responsabilidades para personalizar as perguntas do entrevistador.' 
        },
        interviewerType: { 
          type: 'string', 
          enum: ['tech', 'behavioral', 'hard', 'friendly'],
          description: 'Personalidade do entrevistador: "tech" (técnico focado em hard skills), "behavioral" (focado em comportamental/soft skills), "hard" (exigente/desafiador), "friendly" (amigável/tom mais calmo). Padrão é "friendly".'
        },
        companyName: { 
          type: 'string', 
          description: 'Nome da empresa onde a vaga seria oferecida para tornar a simulação realista.' 
        }
      },
      required: ['jobTitle']
    }
  }
};

export async function runStartInterview(userId: string, args: {
  jobTitle: string;
  jobDescription?: string;
  interviewerType?: 'tech' | 'behavioral' | 'hard' | 'friendly';
  companyName?: string;
}) {
  try {
    const { jobTitle, jobDescription, interviewerType = 'friendly', companyName } = args;

    const insufficientCredits = {
      error: 'Você não tem créditos suficientes para iniciar uma simulação de entrevista (necessário 1 crédito). Acesse a página de créditos para adquirir mais.',
      requiresCredits: true
    };

    // 1. Buscar perfil do candidato (pré-checagem de saldo + contexto do entrevistador)
    const { data: profile } = await supabaseAdmin
      .from('user_profiles')
      .select('credits, full_name, course, university, period, bio, linkedin_url')
      .eq('id', userId)
      .single();

    if ((profile?.credits ?? 0) < 1) {
      return insufficientCredits;
    }

    // 2. Gerar a primeira pergunta do entrevistador (se falhar, lança erro antes de cobrar)
    const firstQuestion = await generateNextInterviewQuestionAI(
      jobTitle,
      jobDescription || null,
      interviewerType,
      [], // Sem histórico ainda
      profile || null,
      companyName || null
    );

    const initialMessages: SimulatorMessage[] = [
      {
        role: 'interviewer',
        content: firstQuestion,
        timestamp: new Date().toISOString(),
      },
    ];

    // 3. Salvar a simulação ANTES de cobrar: se salvar falhar, o usuário não paga por algo que não foi criado
    const { data: simulation, error: saveError } = await supabaseAdmin
      .from('interview_simulations')
      .insert({
        user_id: userId,
        job_title: jobTitle,
        job_description: jobDescription || null,
        interviewer_type: interviewerType,
        status: 'started',
        messages: initialMessages,
        feedback: null,
        company_name: companyName || null,
      })
      .select()
      .single();

    if (saveError || !simulation) {
      console.error('Error saving interview simulation in tool:', saveError);
      return { error: 'Ocorreu um erro ao salvar a simulação de entrevista no banco de dados.' };
    }

    // 4. Cobrar 1 crédito só agora. Se o saldo acabou (ex.: pedido paralelo), descarta a simulação criada
    if (!(await chargeCreditsAfterSuccess(userId, 1, `Simulação de entrevista: ${jobTitle}`))) {
      const { error: discardError } = await supabaseAdmin
        .from('interview_simulations')
        .delete()
        .eq('id', simulation.id)
        .eq('user_id', userId);
      if (discardError) {
        console.error('CRITICAL: simulation created without charge and could not be discarded:', simulation.id, discardError);
      }
      return insufficientCredits;
    }

    const simulatorUrl = `${env.CLIENT_URL}/simulador-entrevistas?id=${simulation.id}`;

    return {
      success: true,
      message: `Simulação para "${jobTitle}" iniciada com sucesso! 1 crédito foi consumido.`,
      simulationId: simulation.id,
      firstQuestion,
      url: simulatorUrl,
    };
  } catch (err: any) {
    console.error('Unexpected error in start_interview tool:', err);
    return { error: `Erro ao iniciar entrevista: ${err.message}` };
  }
}
