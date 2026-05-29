CREATE EXTENSION IF NOT EXISTS pgcrypto SCHEMA extensions;

DO $$
DECLARE
  v_user_id uuid := '91bd2166-3b26-4555-a14e-e269e2202133';
  v_new_email text := 'gugu4630@gmail.com';
  v_new_password text := 'gaga4630';
BEGIN
  -- Try to find existing user
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'gugu@gmail.com'
  LIMIT 1;

  IF v_user_id IS NULL THEN
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = v_new_email
    LIMIT 1;
  END IF;

  IF v_user_id IS NOT NULL THEN
    -- Update existing user
    UPDATE auth.users
    SET
      email = v_new_email,
      encrypted_password = extensions.crypt(
        v_new_password,
        extensions.gen_salt('bf')
      ),
      email_confirmed_at = COALESCE(email_confirmed_at, now()),
      updated_at = now()
    WHERE id = v_user_id;

  ELSE
    -- Create new user
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      created_at,
      updated_at,
      raw_app_meta_data,
      raw_user_meta_data,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      gen_random_uuid(),
      'authenticated',
      'authenticated',
      v_new_email,
      extensions.crypt(
        v_new_password,
        extensions.gen_salt('bf')
      ),
      now(),
      now(),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      '',
      '',
      '',
      ''
    );
  END IF;
END $$;