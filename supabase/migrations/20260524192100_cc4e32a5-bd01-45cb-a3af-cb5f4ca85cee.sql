-- A policy anterior era restritiva demais e bloqueava inserts legítimos do checkout.
-- Mantemos verificações mínimas (origem válida, status inicial, valor positivo,
-- dias entre 1-7 e CPF com 11 dígitos) que são suficientes pra barrar abuso óbvio
-- sem travar clientes reais. As triggers de auditoria e anti-wipe continuam ativas.
DROP POLICY IF EXISTS "Anyone can create valid orders" ON public.orders;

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