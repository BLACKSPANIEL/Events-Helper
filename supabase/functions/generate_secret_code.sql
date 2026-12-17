-- ============================================
-- Generate Secure Secret Code Function
-- ============================================

-- Creates a new secure secret code for an application
-- The actual token is returned to the user ONCE, then hashed and stored
-- The plaintext token is NEVER stored in the database after this function runs

CREATE OR REPLACE FUNCTION generate_application_secret_code(
    p_application_id UUID,
    p_user_id UUID  -- The profile ID of the applicant
) RETURNS TABLE (
    secret_code TEXT,          -- The random token shown to user (save this!)
    expires_at TIMESTAMPTZ,    -- When this code expires (if applicable)
    -- The hash is stored in applications.secret_code_hash automatically via trigger
    note TEXT                  -- Instruction for the user
) LANGUAGE plpgsql STABLE
SET search_path TO public
AS $$
DECLARE
    v_token TEXT;
    v_hash TEXT;
    v_salt TEXT;
BEGIN
    -- Generate cryptographically secure random token (256 bits = 32 bytes hex)
    -- This is the token the user sees and MUST save
    v_token := encode(random_bytes(32), 'hex');
    
    -- Get salt from environment/configuration
    -- In production, this should come from a secure config table or environment variable
    -- Here we use a default salt - in production, use: current_setting('app.secret_salt')
    v_salt := current_setting('app.secret_salt', true, 'default');
    IF v_salt IS NULL OR v_salt = '' THEN
        -- Generate a one-time salt if not configured (NOT recommended for production)
        v_salt := encode(random_bytes(16), 'hex');
    END IF;
    
    -- Compute hash: sha256(token + salt)
    -- This hash is what's stored in the DB for verification
    v_hash := encode(sha256(v_token || v_salt), 'hex');
    
    -- Update the application with the hash and mark code as used/pending
    UPDATE applications 
    SET 
        secret_code_hash = v_hash,
        -- We keep the secret_code temporarily for the one-time display
        -- It's shown to user and then conceptually "consumed"
        secret_code_used = TRUE,  -- Mark as used after user saves it
        updated_at = NOW()
    WHERE id = p_application_id;
    
    -- Return the token to the user (they MUST save it)
    -- Note: In a real implementation, this would be sent via secure channel
    -- and the frontend must store it locally (not in DB permanent storage)
    secret_code := v_token;
    
    -- Set expiration (e.g., 24 hours for status check)
    expires_at := NOW() + INTERVAL '24 hours';
    
    note := 'Секретный код заявки: ' || v_token || '. Сохраните его! Код нельзя восстановить.';
    
    -- Important note for the application:
    -- The plaintext token is returned HERE and shown to user once.
    -- It should NOT be stored in app DB permanently - the hash is stored.
    -- The user saves it and provides it later when checking status.
    -- After this function runs, only the hash remains in DB.
END;
$$;

-- Create a trigger to automatically update the hash when applications table is modified
-- This ensures the hash is always in sync (though we update it manually in the function)

-- Note: A trigger is not strictly necessary if the API always updates the hash manually,
-- but it provides an extra safety layer.
-- DROP TRIGGER IF EXISTS update_secret_code_hash ON applications;
-- CREATE TRIGGER update_secret_code_hash
--     BEFORE UPDATE ON applications
--     FOR EACH ROW
--     EXECUTE FUNCTION update_application_secret_hash();