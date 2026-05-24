UPDATE auth.users
SET 
  email = 'guga4646@gmail.com',
  encrypted_password = crypt('huhu4646', gen_salt('bf')),
  email_confirmed_at = COALESCE(email_confirmed_at, now()),
  updated_at = now()
WHERE id = '9bfd78f1-da19-4c70-86ee-cc78b7d2d9b9';

UPDATE auth.identities
SET 
  identity_data = jsonb_set(identity_data, '{email}', '"guga4646@gmail.com"'),
  updated_at = now()
WHERE user_id = '9bfd78f1-da19-4c70-86ee-cc78b7d2d9b9' AND provider = 'email';