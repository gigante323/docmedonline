REVOKE ALL ON FUNCTION public.audit_orders_changes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_orders_delete() FROM PUBLIC, anon, authenticated;