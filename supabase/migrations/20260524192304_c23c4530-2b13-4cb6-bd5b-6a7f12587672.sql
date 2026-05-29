DROP POLICY IF EXISTS "Anyone can create orders" ON public.orders;
CREATE POLICY "Anyone can create orders"
  ON public.orders
  FOR INSERT
  TO public
  WITH CHECK (
    source IN ('main', 'vercel')
    AND status = 'pending'
    AND valor > 0
    AND dias_afastamento BETWEEN 1 AND 7
    AND length(regexp_replace(coalesce(cpf, ''), '\D', '', 'g')) = 11
  );