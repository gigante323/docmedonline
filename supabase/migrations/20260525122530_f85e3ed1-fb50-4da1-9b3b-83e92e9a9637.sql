
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS pix_copy_paste text,
  ADD COLUMN IF NOT EXISTS pix_qr_code_base64 text,
  ADD COLUMN IF NOT EXISTS pix_transaction_id text,
  ADD COLUMN IF NOT EXISTS pix_generated_at timestamptz;
