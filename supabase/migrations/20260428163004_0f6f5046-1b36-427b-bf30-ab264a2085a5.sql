ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'main';
CREATE INDEX IF NOT EXISTS idx_orders_source ON public.orders(source);