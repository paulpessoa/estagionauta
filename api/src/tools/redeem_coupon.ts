import { supabaseAdmin } from '../services/supabase.service.js';

export const redeemCouponDefinition = {
  type: 'function' as const,
  function: {
    name: 'redeem_coupon',
    description: 'Resgata um cupom de desconto promocional para adicionar créditos à conta do usuário. Requer o código do cupom.',
    parameters: {
      type: 'object',
      properties: {
        code: {
          type: 'string',
          description: 'O código do cupom a ser resgatado, exatamente como o usuário informou. Nunca sugira códigos ao usuário.'
        }
      },
      required: ['code']
    }
  }
};

export async function runRedeemCoupon(userId: string, args: { code: string }) {
  try {
    const code = args.code.trim().toUpperCase();
    if (!code) {
      return { error: 'O código do cupom não pode ser vazio.' };
    }

    // Validação, resgate, contagem de usos e crédito acontecem numa única transação no banco.
    // Assim, pedidos em paralelo não passam do limite de usos e uma falha desfaz tudo.
    const { data, error } = await supabaseAdmin.rpc('redeem_coupon', {
      p_user_id: userId,
      p_code: code
    });

    if (error || !data) {
      console.error('Error redeeming coupon via RPC:', error);
      return { error: 'Erro ao adicionar créditos à sua conta. Tente novamente mais tarde.' };
    }

    const result = data as { status: string; credits?: number };

    switch (result.status) {
      case 'ok':
        return {
          success: true,
          message: `Cupom "${code}" resgatado com sucesso! ${result.credits} créditos foram adicionados à sua conta.`,
          creditsAdded: result.credits
        };
      case 'expired':
        return { error: 'Este cupom já expirou.' };
      case 'limit':
        return { error: 'Este cupom atingiu o limite máximo de usos.' };
      case 'already':
        return { error: 'Você já resgatou este cupom anteriormente.' };
      default:
        return { error: 'Cupom inválido ou inexistente.' };
    }
  } catch (err: any) {
    console.error('Unexpected error in redeem_coupon tool:', err);
    return { error: `Erro ao processar resgate do cupom: ${err.message}` };
  }
}
