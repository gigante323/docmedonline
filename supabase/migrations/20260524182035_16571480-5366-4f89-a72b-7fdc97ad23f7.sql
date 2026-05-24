
CREATE TABLE IF NOT EXISTS public.admin_allowed_ips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip text NOT NULL UNIQUE,
  label text,
  added_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_allowed_ips ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read allowed ips" ON public.admin_allowed_ips;
CREATE POLICY "Admins read allowed ips"
ON public.admin_allowed_ips FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'vercel_admin'::public.app_role));

DROP POLICY IF EXISTS "Admins insert allowed ips" ON public.admin_allowed_ips;
CREATE POLICY "Admins insert allowed ips"
ON public.admin_allowed_ips FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role)
            OR public.has_role(auth.uid(), 'vercel_admin'::public.app_role));

DROP POLICY IF EXISTS "Admins delete allowed ips" ON public.admin_allowed_ips;
CREATE POLICY "Admins delete allowed ips"
ON public.admin_allowed_ips FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'vercel_admin'::public.app_role));

-- Setting used to invalidate older admin sessions
INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('admin_force_logout_before', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), now())
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value, updated_at = now();
