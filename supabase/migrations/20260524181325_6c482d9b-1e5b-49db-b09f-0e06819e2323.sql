
-- ============ CERTIFICATES BUCKET ============
-- Allow direct file reads (needed so customers can open their PDF link and the QR validation works)
-- but block listing the bucket contents.
DROP POLICY IF EXISTS "Qualquer pessoa pode visualizar os certificados." ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view certificates" ON storage.objects;
DROP POLICY IF EXISTS "Public can read certificate files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can manage certificates" ON storage.objects;

CREATE POLICY "Public can read certificate files"
ON storage.objects FOR SELECT
TO public
USING (
  bucket_id = 'certificates'
  AND name IS NOT NULL
  AND position('/' in name) > 0
);

CREATE POLICY "Admins can manage certificates"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'certificates'
  AND (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'vercel_admin'::public.app_role))
)
WITH CHECK (
  bucket_id = 'certificates'
  AND (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'vercel_admin'::public.app_role))
);

-- ============ RECEIPTS BUCKET ============
-- Customers MUST be able to upload receipts (with size/type limits),
-- but only admins can view/list/modify.
DROP POLICY IF EXISTS "Qualquer pessoa pode visualizar os recibos." ON storage.objects;
DROP POLICY IF EXISTS "Qualquer pessoa pode enviar recibos." ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view receipts" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload receipts" ON storage.objects;
DROP POLICY IF EXISTS "Public can upload receipts" ON storage.objects;
DROP POLICY IF EXISTS "Admins can read receipts" ON storage.objects;
DROP POLICY IF EXISTS "Admins can manage receipts" ON storage.objects;

CREATE POLICY "Public can upload receipts"
ON storage.objects FOR INSERT
TO public
WITH CHECK (
  bucket_id = 'receipts'
  AND (lower(storage.extension(name)) = ANY (ARRAY['png','jpg','jpeg','webp','pdf']))
  AND (metadata->>'size' IS NULL OR (metadata->>'size')::bigint <= 5242880)
);

CREATE POLICY "Admins can read receipts"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'receipts'
  AND (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'vercel_admin'::public.app_role))
);

CREATE POLICY "Admins can manage receipts"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'receipts'
  AND (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'vercel_admin'::public.app_role))
)
WITH CHECK (
  bucket_id = 'receipts'
  AND (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'vercel_admin'::public.app_role))
);

-- Make receipts bucket private so the SELECT policy actually gates reads
UPDATE storage.buckets SET public = false WHERE id = 'receipts';
