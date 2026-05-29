
CREATE TABLE public.archived_orders (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  original_order_id uuid,
  status text NOT NULL,
  valor numeric NOT NULL,
  created_at timestamp with time zone NOT NULL,
  archived_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.archived_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read archived orders"
  ON public.archived_orders FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert archived orders"
  ON public.archived_orders FOR INSERT TO authenticated
  WITH CHECK (true);
