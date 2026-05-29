CREATE OR REPLACE FUNCTION public.prevent_orders_pii_wipe()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM 'wiped' AND (
    NEW.status = 'wiped'
    OR NULLIF(BTRIM(NEW.nome_completo), '') IS NULL
    OR NULLIF(BTRIM(NEW.cpf), '') IS NULL
    OR NULLIF(BTRIM(NEW.email), '') IS NULL
    OR NULLIF(BTRIM(NEW.telefone), '') IS NULL
    OR COALESCE(NEW.valor, 0) <= 0
    OR (OLD.pdf_url IS NOT NULL AND NEW.pdf_url IS NULL)
  ) THEN
    RAISE EXCEPTION 'Alteração bloqueada: não é permitido apagar/anonimizar dados de pedidos existentes.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_orders_pii_wipe ON public.orders;
CREATE TRIGGER prevent_orders_pii_wipe
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.prevent_orders_pii_wipe();

REVOKE ALL ON FUNCTION public.prevent_orders_pii_wipe() FROM PUBLIC, anon, authenticated;