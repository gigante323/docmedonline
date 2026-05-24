-- Limpar pedidos de teste criados durante o debug
ALTER TABLE public.orders DISABLE TRIGGER prevent_orders_delete;
DELETE FROM public.orders WHERE nome_completo IN ('QA5','QA6');
ALTER TABLE public.orders ENABLE TRIGGER prevent_orders_delete;