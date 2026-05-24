SET lock_timeout = '5s';

DROP POLICY IF EXISTS "Anyone can create orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can create valid orders" ON public.orders;

CREATE POLICY "Anyone can create valid orders"
ON public.orders
FOR INSERT
TO public
WITH CHECK (
  source IN ('main', 'vercel')
  AND status = 'pending'
  AND valor > 0
  AND dias_afastamento BETWEEN 1 AND 7
  AND NULLIF(BTRIM(tipo_atestado), '') IS NOT NULL
  AND NULLIF(BTRIM(doenca), '') IS NOT NULL
  AND data_inicio IS NOT NULL
  AND NULLIF(BTRIM(horario_chegada), '') IS NOT NULL
  AND NULLIF(BTRIM(nome_completo), '') IS NOT NULL
  AND data_nascimento IS NOT NULL
  AND LENGTH(REGEXP_REPLACE(cpf, '\D', '', 'g')) = 11
  AND POSITION('@' IN email) > 1
  AND LENGTH(REGEXP_REPLACE(telefone, '\D', '', 'g')) >= 10
  AND NULLIF(BTRIM(cep), '') IS NOT NULL
  AND NULLIF(BTRIM(estado), '') IS NOT NULL
  AND NULLIF(BTRIM(cidade), '') IS NOT NULL
  AND NULLIF(BTRIM(rua), '') IS NOT NULL
  AND NULLIF(BTRIM(numero), '') IS NOT NULL
  AND NULLIF(BTRIM(bairro), '') IS NOT NULL
  AND NULLIF(BTRIM(unidade_nome), '') IS NOT NULL
  AND NULLIF(BTRIM(unidade_place_id), '') IS NOT NULL
);