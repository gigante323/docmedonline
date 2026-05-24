DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'order_audit_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_audit_logs;
  END IF;
END $$;
ALTER TABLE public.order_audit_logs REPLICA IDENTITY FULL;