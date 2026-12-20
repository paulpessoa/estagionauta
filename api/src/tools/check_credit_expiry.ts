import { supabaseAdmin } from '../services/supabase.service.js';

export const checkCreditExpiryDefinition = {
  type: 'function' as const,
  function: {
    name: 'check_credit_expiry',
    description: 'Consulta o saldo atual de créditos detalhado em lotes (FIFO), informando a data exata de validade e expiração de cada lote de créditos adquiridos.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
};

export async function runCheckCreditExpiry(userId: string) {
  try {
    // 1. Buscar todas as transações do usuário
    const { data: txs, error } = await supabaseAdmin
      .from('credit_transactions')
      .select('type, amount, expires_at, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching transactions for expiry check:', error);
      return { error: `Erro ao consultar lotes de créditos: ${error.message}` };
    }

    // 2. Calcular total utilizado (usage)
    const totalUsed = (txs || [])
      .filter(tx => tx.type === 'usage')
      .reduce((sum, tx) => sum + tx.amount, 0);

    // 3. FIFO sobre TODOS os depósitos (compras, bônus, cupons), do mais antigo ao mais novo,
    // igual ao get_active_credits do banco. Cada lote é classificado pela própria validade
    // (expires_at), não pelo tipo: bônus de cupom e de tarefa vencem em 2 meses, o de boas-vindas não vence.
    let remainingUsed = totalUsed;
    type ActiveBatch = { amount: number; expiresAt: Date | null; dateStr: string };
    type ExpiredBatch = { amount: number; expiredAt: Date; dateStr: string };
    const activePurchaseBatches: ActiveBatch[] = [];
    const expiredPurchaseBatches: ExpiredBatch[] = [];
    const activeBonusBatches: ActiveBatch[] = [];
    const expiredBonusBatches: ExpiredBatch[] = [];
    const now = new Date();

    const deposits = (txs || []).filter(tx => tx.type !== 'usage');

    for (const d of deposits) {
      if (remainingUsed >= d.amount) {
        remainingUsed -= d.amount;
        continue;
      }

      const availableAmount = d.amount - remainingUsed;
      remainingUsed = 0;

      const isPurchase = d.type === 'purchase';
      const expiryDate = d.expires_at ? new Date(d.expires_at) : null;

      if (expiryDate && expiryDate <= now) {
        const expired = { amount: availableAmount, expiredAt: expiryDate, dateStr: expiryDate.toLocaleDateString('pt-BR') };
        (isPurchase ? expiredPurchaseBatches : expiredBonusBatches).push(expired);
      } else {
        const active = {
          amount: availableAmount,
          expiresAt: expiryDate,
          dateStr: expiryDate ? expiryDate.toLocaleDateString('pt-BR') : 'Sem expiração'
        };
        (isPurchase ? activePurchaseBatches : activeBonusBatches).push(active);
      }
    }

    const totalBonus = activeBonusBatches.reduce((sum, batch) => sum + batch.amount, 0);

    const activeList = [];
    for (const batch of activeBonusBatches) {
      const expStr = batch.expiresAt ? `expiram em ${batch.dateStr}` : 'Sem data de expiração';
      activeList.push(`- **${batch.amount} créditos** recebidos como bônus (${expStr})`);
    }

    for (const batch of activePurchaseBatches) {
      const expStr = batch.expiresAt 
        ? `expiram em ${batch.dateStr}` 
        : 'sem data de expiração';
      activeList.push(`- **${batch.amount} créditos** adquiridos (${expStr})`);
    }

    const messageLines = [];
    messageLines.push('Lotes de Créditos Ativos:');
    if (activeList.length > 0) {
      messageLines.push(...activeList);
    } else {
      messageLines.push('Nenhum crédito ativo no momento.');
    }

    const allExpired = [...expiredPurchaseBatches, ...expiredBonusBatches];
    if (allExpired.length > 0) {
      messageLines.push('\nLotes expirados recentemente:');
      for (const batch of allExpired) {
        messageLines.push(`- ${batch.amount} créditos expirados em ${batch.dateStr}`);
      }
    }

    return {
      success: true,
      activeBatches: activePurchaseBatches,
      expiredBatches: expiredPurchaseBatches,
      bonusBatches: activeBonusBatches,
      expiredBonusBatches,
      bonusCredits: totalBonus,
      message: messageLines.join('\n')
    };
  } catch (err: any) {
    console.error('Unexpected error in check_credit_expiry tool:', err);
    return { error: `Erro inesperado ao verificar expirações: ${err.message}` };
  }
}
