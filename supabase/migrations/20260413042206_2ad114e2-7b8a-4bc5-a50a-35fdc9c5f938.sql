CREATE POLICY "Anyone can update receipts"
ON storage.objects
FOR UPDATE
USING (bucket_id = 'receipts')
WITH CHECK (bucket_id = 'receipts');
