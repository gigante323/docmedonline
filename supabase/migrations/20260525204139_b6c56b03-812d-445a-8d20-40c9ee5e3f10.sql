ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS doctor_nome_override text,
ADD COLUMN IF NOT EXISTS doctor_crm_override text;