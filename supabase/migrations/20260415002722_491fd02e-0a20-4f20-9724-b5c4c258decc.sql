CREATE POLICY "Authenticated users can insert settings"
ON public.app_settings
FOR INSERT
TO authenticated
WITH CHECK (true);