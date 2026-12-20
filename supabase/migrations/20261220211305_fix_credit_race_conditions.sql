-- Migration: close the credit race conditions and stop task rewards from counting as purchases.
--
-- Problems fixed:
-- 1. consume_credits / add_credits / reward_referrer_bonus read the balance and then
--    wrote, with no lock. Parallel requests all passed the balance check (spending one
--    credit several times) and could pay the referral bonus twice past the 15 credit cap.
--    Each function now locks the user's profile row first (FOR UPDATE), so calls for the
--    same user run one after the other. The order is always invited user, then referrer.
--    A referrer always exists before the user they invite, so there is no lock cycle.
-- 2. claiming a task reward did "check, upsert, add_credits" in separate calls: N parallel
--    claims paid N times, and the rollback after a failure reopened an already paid task.
--    claim_task_reward() does the claim and the credit in one transaction.
-- 3. rewards went through add_credits, which records a 'purchase', adds to
--    total_credits_purchased and pays the referrer the "first purchase" bonus. A reward is
--    now recorded as a 'bonus' (still valid for 2 months, as before).
--
-- Rules followed (see 20261206000000 and 20261219000000):
-- - only CREATE OR REPLACE, no DROP and no signature change on existing functions, so the
--   existing grants stay; SET search_path is repeated because OR REPLACE would clear it;
-- - the new function gets its own REVOKE / GRANT in this file.
-- Rollback: the previous bodies are in 20260603000000 (add_credits), 20260602000100
-- (consume_credits, reward_referrer_bonus). Re-apply them, then
-- ALTER FUNCTION ... SET search_path = public, extensions, pg_temp, and drop claim_task_reward.

-- 1. consume_credits: lock the user, then check and debit.
CREATE OR REPLACE FUNCTION public.consume_credits(user_uuid uuid, amount integer, description text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  current_active_credits integer;
BEGIN
  PERFORM 1 FROM public.user_profiles WHERE id = user_uuid FOR UPDATE;

  current_active_credits := get_active_credits(user_uuid);

  IF current_active_credits < amount THEN
    RETURN FALSE;
  END IF;

  INSERT INTO credit_transactions (user_id, type, amount, description)
  VALUES (user_uuid, 'usage', amount, description);

  PERFORM get_active_credits(user_uuid);

  UPDATE user_profiles
  SET total_credits_used = total_credits_used + amount
  WHERE id = user_uuid;

  -- Trigger signup referral reward check for the referrer
  PERFORM check_and_trigger_referral_signup_bonus(user_uuid);

  RETURN TRUE;
END;
$$;

-- 2. add_credits: lock the user first. This also makes a duplicated Stripe webhook that
-- arrives in parallel wait for the first one, and then hit the idempotency check.
CREATE OR REPLACE FUNCTION public.add_credits(user_uuid uuid, amount integer, description text, stripe_payment_intent_id text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  ref_by_id uuid;
  has_purchased_before boolean;
  user_email text;
BEGIN
  PERFORM 1 FROM public.user_profiles WHERE id = user_uuid FOR UPDATE;

  -- Check for duplicate processing of the same Stripe payment
  IF stripe_payment_intent_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM credit_transactions WHERE credit_transactions.stripe_payment_intent_id = add_credits.stripe_payment_intent_id
  ) THEN
    -- Already processed, return immediately to ensure idempotency
    RETURN;
  END IF;

  -- Check if they purchased before
  SELECT (total_credits_purchased > 0), email INTO has_purchased_before, user_email
  FROM user_profiles WHERE id = user_uuid;

  -- Insert the purchase transaction (with 2 months expiration)
  INSERT INTO credit_transactions (user_id, type, amount, description, stripe_payment_intent_id, expires_at)
  VALUES (user_uuid, 'purchase', amount, description, stripe_payment_intent_id, NOW() + INTERVAL '2 months');

  PERFORM get_active_credits(user_uuid);

  UPDATE user_profiles
  SET total_credits_purchased = total_credits_purchased + amount
  WHERE id = user_uuid;

  -- If they have a referrer and this is their first purchase, reward the referrer!
  IF NOT has_purchased_before THEN
    SELECT referred_by INTO ref_by_id FROM user_profiles WHERE id = user_uuid;
    IF ref_by_id IS NOT NULL THEN
      -- Reward 5 credits (subject to 15 credits limit)
      PERFORM reward_referrer_bonus(ref_by_id, user_uuid, 5, 'Bônus: Primeira compra do indicado ' || user_email);

      -- Update invite status to active
      UPDATE public.referral_invites
      SET status = 'active', updated_at = NOW()
      WHERE referrer_id = ref_by_id AND email = user_email;
    END IF;
  END IF;
END;
$$;

-- 3. reward_referrer_bonus: lock the referrer so the 15 credit cap cannot be passed by
-- two invited users acting at the same time.
CREATE OR REPLACE FUNCTION public.reward_referrer_bonus(referrer_uuid uuid, invited_uuid uuid, reward_amount integer, reward_description text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  total_earned integer;
  adjusted_amount integer;
BEGIN
  PERFORM 1 FROM public.user_profiles WHERE id = referrer_uuid FOR UPDATE;

  -- Get total referral bonus credits already earned by this referrer (both registration and first purchase rewards)
  SELECT COALESCE(SUM(amount), 0) INTO total_earned
  FROM public.credit_transactions
  WHERE user_id = referrer_uuid
    AND type = 'bonus'
    AND (description LIKE 'Indicação de amigo:%' OR description LIKE 'Bônus: Primeira compra do indicado%');

  IF total_earned >= 15 THEN
    RETURN;
  END IF;

  adjusted_amount := LEAST(reward_amount, 15 - total_earned);

  IF adjusted_amount > 0 THEN
    INSERT INTO public.credit_transactions (user_id, type, amount, description)
    VALUES (referrer_uuid, 'bonus', adjusted_amount, reward_description);

    -- Recalculate referrer balance cache
    PERFORM get_active_credits(referrer_uuid);
  END IF;
END;
$$;

-- 4. claim_task_reward: claim and credit in one transaction. Returns true when this call
-- paid the reward, false when the task was already claimed. A failure rolls everything
-- back, so the task is never left marked as claimed without the credit.
-- Parameters are prefixed with p_ so they do not clash with the user_tasks columns.
CREATE OR REPLACE FUNCTION public.claim_task_reward(p_user_id uuid, p_task_key text, p_amount integer, p_description text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  claimed_rows integer;
BEGIN
  PERFORM 1 FROM public.user_profiles WHERE id = p_user_id FOR UPDATE;

  INSERT INTO public.user_tasks (user_id, task_key, completed, claimed, completed_at, claimed_at)
  VALUES (p_user_id, p_task_key, TRUE, TRUE, NOW(), NOW())
  ON CONFLICT (user_id, task_key) DO UPDATE
    SET completed = TRUE,
        claimed = TRUE,
        completed_at = COALESCE(public.user_tasks.completed_at, NOW()),
        claimed_at = NOW()
    WHERE public.user_tasks.claimed = FALSE;

  GET DIAGNOSTICS claimed_rows = ROW_COUNT;
  IF claimed_rows = 0 THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.credit_transactions (user_id, type, amount, description, expires_at)
  VALUES (p_user_id, 'bonus', p_amount, p_description, NOW() + INTERVAL '2 months');

  PERFORM get_active_credits(p_user_id);

  RETURN TRUE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_task_reward(uuid, text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_task_reward(uuid, text, integer, text) TO service_role;
