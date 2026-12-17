-- ============================================
-- Secure Application Status Check Function
-- ============================================

-- This function verifies application status using hashed secret code
-- It does NOT expose the secret code or application existence without proper verification
-- Uses pgcrypto for secure hash comparison

CREATE OR REPLACE FUNCTION check_application_status(
    p_application_id UUID,
    p_secret_code TEXT,
    p_salt TEXT  -- Salt from environment, passed as parameter for security
) RETURNS TABLE (
    id UUID,
    status TEXT,
    nickname TEXT,
    server_code TEXT,
    category_name TEXT,
    submitted_at TIMESTAMPTZ,
    reglement_accepted BOOLEAN,
    -- Deliberately NOT returning: secret_code, internal_comments, sensitive_data
) LANGUAGE sql STABLE
SET search_path TO public
AS $$
-- Use pgcrypto's hash extension for comparison
-- The secret_code_hash stored in DB = sha256(secret_code + salt)
-- We compare the hash of the provided code + stored salt
SELECT 
    a.id::UUID,
    a.status::TEXT,
    a.applicant_nickname,
    s.code::TEXT AS server_code,
    cat.name::TEXT AS category_name,
    a.submitted_at,
    a.reglement_accepted,
    -- Note: We DO NOT return secret_code, internal comments, or other sensitive data
    -- Even if the hash matches, we limit what data is exposed
FROM applications a
JOIN servers s ON a.server_id = s.id
JOIN application_categories cat ON a.category_id = cat.id
WHERE a.id = p_application_id
-- Secure comparison: hash the provided code with the same salt and compare
AND a.secret_code_hash = encode(sha256(p_secret_code || p_salt), 'hex');
$$;

-- Alternative function using crypt() if preferred:
-- CREATE OR REPLACE FUNCTION check_application_status_crypt(
--     p_application_id UUID,
--     p_secret_code TEXT
-- ) RETURNS TABLE (...) LANGUAGE sql STABLE AS $$
-- SELECT ... AND a.secret_code_hash = crypt(p_secret_code, a.secret_code_hash);
-- $$;