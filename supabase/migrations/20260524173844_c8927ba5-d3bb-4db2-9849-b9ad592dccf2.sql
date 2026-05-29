
-- Grant admin role to the existing operator so the Admin panel keeps working
INSERT INTO public.user_roles (user_id, role)
SELECT '91bd2166-3b26-4555-a14e-e269e2202133'::uuid, 'admin'::app_role
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_roles
  WHERE user_id = '91bd2166-3b26-4555-a14e-e269e2202133' AND role = 'admin'
);

-- Helper: admin-or-vercel-admin convenience
-- (we reuse has_role which already exists)

-- ============ app_settings ============
DROP POLICY IF EXISTS "Authenticated users can insert settings" ON public.app_settings;
DROP POLICY IF EXISTS "Authenticated users can update settings" ON public.app_settings;

CREATE POLICY "Admins can insert settings" ON public.app_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin'));

CREATE POLICY "Admins can update settings" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin'));

-- ============ archived_orders ============
DROP POLICY IF EXISTS "Authenticated users can insert archived orders" ON public.archived_orders;
DROP POLICY IF EXISTS "Authenticated users can read archived orders" ON public.archived_orders;

CREATE POLICY "Admins can read archived orders" ON public.archived_orders
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin'));

CREATE POLICY "Admins can insert archived orders" ON public.archived_orders
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin'));

-- ============ orders ============
DROP POLICY IF EXISTS "Authenticated users can view orders" ON public.orders;
DROP POLICY IF EXISTS "Authenticated users can update orders" ON public.orders;
DROP POLICY IF EXISTS "Authenticated users can delete orders" ON public.orders;

CREATE POLICY "Admins can view orders" ON public.orders
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin'));

CREATE POLICY "Admins can update orders" ON public.orders
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin'));

CREATE POLICY "Admins can delete orders" ON public.orders
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin'));

-- ============ Storage: receipts ============
DROP POLICY IF EXISTS "Anyone can update receipts" ON storage.objects;

CREATE POLICY "Admins can update receipts" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'receipts' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin')))
  WITH CHECK (bucket_id = 'receipts' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin')));

-- ============ Storage: certificates ============
DROP POLICY IF EXISTS "Anyone can upload certificates" ON storage.objects;

CREATE POLICY "Admins can upload certificates" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'certificates' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vercel_admin')));

-- ============ Revoke SECURITY DEFINER pgmq wrappers from public/anon/authenticated ============
REVOKE ALL ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;

-- Set search_path on those SECURITY DEFINER functions
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public, pgmq;
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public, pgmq;
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public, pgmq;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public, pgmq;
