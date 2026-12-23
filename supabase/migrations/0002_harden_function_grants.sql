-- Harden SECURITY DEFINER function execution grants in Supabase.
-- Supabase grants EXECUTE to `anon` by default in `public`; revoke from PUBLIC and anon
-- on all privileged functions, and revoke from `authenticated` on trigger/internal helpers.

REVOKE EXECUTE ON FUNCTION public.apply_post_lift_adjustment(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.auto_create_member_instalments() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.confirm_payment(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_member_of_group(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_own_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_owner() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff_or_owner() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reallocate_member_payments(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.recalculate_member_instalments(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.record_lift(uuid, uuid, integer, date, numeric, public.payment_method, text, date, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.record_payment(uuid, numeric, public.payment_method, date, text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reject_payment(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reverse_lift(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.update_payment(uuid, numeric, public.payment_method, date, text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.validate_member_slot() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.void_payment(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.write_audit_log() FROM PUBLIC, anon, authenticated;
