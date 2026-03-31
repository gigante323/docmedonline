CREATE TABLE public.app_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read settings" ON public.app_settings FOR SELECT TO public USING (true);

INSERT INTO public.app_settings (key, value) VALUES 
  ('pix_key', '947a5771-72d0-43b8-81d0-5d083424fd5f'),
  ('merchant_name', 'MEDICINA ONLINE BRASIL'),
  ('merchant_city', 'SAO PAULO');