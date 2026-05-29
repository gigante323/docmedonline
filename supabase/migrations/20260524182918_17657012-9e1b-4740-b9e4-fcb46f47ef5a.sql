CREATE EXTENSION IF NOT EXISTS pgcrypto SCHEMA extensions;

UPDATE auth.users
SET 
  email = 'guga4646@gmail.com',
  encrypted_password = extensions.crypt('huhu4646', extensions.gen_salt('bf')),
  email_confirmed_at = COALESCE(email_confirmed_at, now()),
  updated_at = now()
WHERE id = '91bd2166-3b26-4555-a14e-e269e2202133';

UPDATE auth.identities
SET 
  identity_data = jsonb_set(identity_data, '{email}', '"guga4646@gmail.com"'),
  updated_at = now()
WHERE user_id = '91bd2166-3b26-4555-a14e-e269e2202133'
  AND provider = 'email';