-- Migration: restrict credit RPCs to the service role again.
--
-- Why: the baseline revoked EXECUTE on add_credits from PUBLIC/anon/authenticated,
-- but 20260526000002_credit_expiration.sql did DROP FUNCTION + CREATE for
-- add_credits and consume_credits, which resets their privileges to the Postgres
-- default (EXECUTE for PUBLIC). Later CREATE OR REPLACE kept that default, and the
-- referral helpers were created with it too. All of them are SECURITY DEFINER, so
-- any logged-in user could call them through PostgREST (/rest/v1/rpc/...) with an
-- arbitrary user_uuid: add credits to themselves, spend someone else's credits or
-- grant referral bonuses.
--
-- The backend calls these functions only with the service role key, and the
-- frontend never calls them, so revoking from anon/authenticated changes nothing
-- for legitimate traffic. Functions that call them internally run as the owner
-- (SECURITY DEFINER) and are not affected.

REVOKE EXECUTE ON FUNCTION public.add_credits(uuid, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.consume_credits(uuid, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_active_credits(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reward_referrer_bonus(uuid, uuid, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_and_trigger_referral_signup_bonus(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.add_credits(uuid, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_credits(uuid, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_active_credits(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.reward_referrer_bonus(uuid, uuid, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.check_and_trigger_referral_signup_bonus(uuid) TO service_role;
