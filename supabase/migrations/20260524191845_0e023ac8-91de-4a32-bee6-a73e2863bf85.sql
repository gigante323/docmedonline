-- Restaura os GRANTs perdidos para que clientes (anon) e admins (authenticated)
-- consigam executar INSERT/SELECT sobre orders. As policies RLS continuam
-- vigentes e seguem controlando o que cada role pode efetivamente fazer.
GRANT SELECT, INSERT, UPDATE ON public.orders TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;