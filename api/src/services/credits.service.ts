import { supabaseAdmin } from './supabase.service.js';

/**
 * Debits credits for an AI feature, to be called only after the AI call has
 * produced a usable result.
 *
 * Why: the routes used to debit before calling the AI and never refunded, so a
 * provider outage or a thrown error cost the user credits for nothing. Charging
 * afterwards means a failed call never reaches this function, and the debit
 * itself stays atomic: `consume_credits` re-checks the balance and inserts the
 * usage row inside a single database call, so the balance can never go negative.
 *
 * Trade-off: if the same user spends the balance in a parallel request between
 * the route's balance pre-check and this call, this returns false and the route
 * must discard the result (402) instead of handing it out for free.
 *
 * @returns true when the debit was recorded; false when the balance was
 * insufficient or the RPC failed.
 */
export async function chargeCreditsAfterSuccess(
  userId: string,
  amount: number,
  description: string
): Promise<boolean> {
  const { data, error } = await supabaseAdmin.rpc('consume_credits', {
    user_uuid: userId,
    amount,
    description,
  });

  if (error || !data) {
    console.error('Credits consumption error:', error);
    return false;
  }

  return true;
}
