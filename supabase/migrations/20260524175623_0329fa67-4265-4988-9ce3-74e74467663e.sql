CREATE TABLE IF NOT EXISTS public.order_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid,
  action text NOT NULL,
  changed_by uuid,
  client_ip text,
  user_agent text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.order_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read order audit logs" ON public.order_audit_logs;
CREATE POLICY "Admins can read order audit logs"
ON public.order_audit_logs
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'vercel_admin'::app_role));

CREATE OR REPLACE FUNCTION public.audit_orders_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  headers jsonb := '{}'::jsonb;
BEGIN
  BEGIN
    headers := COALESCE(NULLIF(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    headers := '{}'::jsonb;
  END;

  INSERT INTO public.order_audit_logs (
    order_id,
    action,
    changed_by,
    client_ip,
    user_agent,
    old_data,
    new_data
  ) VALUES (
    COALESCE(NEW.id, OLD.id),
    TG_OP,
    auth.uid(),
    COALESCE(headers->>'x-forwarded-for', headers->>'x-real-ip', headers->>'cf-connecting-ip'),
    headers->>'user-agent',
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS audit_orders_update_delete ON public.orders;
CREATE TRIGGER audit_orders_update_delete
AFTER UPDATE OR DELETE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.audit_orders_changes();

CREATE OR REPLACE FUNCTION public.prevent_orders_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Pedidos não podem ser excluídos permanentemente. Use alteração de status/arquivamento seguro.';
END;
$$;

DROP TRIGGER IF EXISTS prevent_orders_delete ON public.orders;
CREATE TRIGGER prevent_orders_delete
BEFORE DELETE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.prevent_orders_delete();

DROP POLICY IF EXISTS "Admins can delete orders" ON public.orders;