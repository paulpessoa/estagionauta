export const calculateRecessDefinition = {
  type: 'function' as const,
  function: {
    name: 'calculate_recess',
    description: 'Calcula os dias e o valor proporcional de recesso (férias) de um estágio com base na data de início, data de término (opcional, padrão hoje) e valor da bolsa-auxílio.',
    parameters: {
      type: 'object',
      properties: {
        startDate: {
          type: 'string',
          description: 'Data de início do estágio no formato YYYY-MM-DD.',
        },
        endDate: {
          type: 'string',
          description: 'Data de término do estágio no formato YYYY-MM-DD (opcional, padrão hoje).',
        },
        salario: {
          type: 'number',
          description: 'Valor da bolsa-auxílio mensal em Reais (ex: 1200.00).',
        },
      },
      required: ['startDate', 'salario'],
    },
  },
};

// Mesma regra de src/lib/recess.ts (calculadora do site): mude as duas juntas.
// Meses de calendário, contando o último dia; sobra de 15 dias ou mais vale um mês.
const DAY = 24 * 60 * 60 * 1000;

function monthsOfInternship(startDate: string, endDate: string): number {
  const [year, month, day] = startDate.split('-').map(Number);
  const [endYear, endMonth, endDay] = endDate.split('-').map(Number);
  const end = Date.UTC(endYear, endMonth - 1, endDay) + DAY;

  const anniversary = (months: number) => {
    const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
    return Date.UTC(year, month - 1 + months, Math.min(day, lastDay));
  };

  let months = (endYear - year) * 12 + (endMonth - month) + 1;
  while (months > 0 && anniversary(months) > end) months--;
  const leftover = (end - anniversary(months)) / DAY;
  return Math.max(0, leftover >= 15 ? months + 1 : months);
}

export async function runCalculateRecess(args: {
  startDate: string;
  endDate?: string;
  salario: number;
}) {
  try {
    const { startDate, endDate, salario } = args;
    // Sem data final, vale hoje no horário de Brasília (o servidor roda em UTC)
    const lastDate = endDate || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife' }).format(new Date());

    if (isNaN(Date.parse(startDate))) {
      return { error: 'Data de início inválida. Use o formato YYYY-MM-DD.' };
    }

    const monthsWorked = monthsOfInternship(startDate, lastDate);

    // For every 12 months, student gets 30 days of recess
    const diasRecesso = Math.max(0, Math.floor((monthsWorked / 12) * 30));

    // Calculate daily salary
    const salarioDiario = salario / 30;

    // Calculate recess payment (same as salary)
    const valorRecesso = diasRecesso * salarioDiario;

    return {
      success: true,
      monthsWorked,
      diasRecesso,
      valorRecesso: parseFloat(valorRecesso.toFixed(2)),
      salarioDiario: parseFloat(salarioDiario.toFixed(2)),
      formula: 'Dias = (Meses Trabalhados ÷ 12) × 30; Valor = Dias × (Salário Mensal ÷ 30)',
    };
  } catch (err: any) {
    return { error: `Erro ao calcular recesso: ${err.message}` };
  }
}
