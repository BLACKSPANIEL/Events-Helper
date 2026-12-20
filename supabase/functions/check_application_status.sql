-- ============================================
-- Public application status check by public_number + secret code
-- Only callable by service_role. Salt is supplied from APP_SECRET_SALT.
-- ============================================

CREATE OR REPLACE FUNCTION public.constant_time_equal(p_left TEXT, p_right TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog
AS $$
DECLARE
    v_diff INTEGER := 0;
    v_len INTEGER;
    i INTEGER;
BEGIN
    IF p_left IS NULL OR p_right IS NULL THEN
        RETURN FALSE;
    END IF;

    v_len := length(p_left);
    IF v_len <> length(p_right) THEN
        RETURN FALSE;
    END IF;

    FOR i IN 1..v_len LOOP
        v_diff := v_diff | (ascii(substr(p_left, i, 1)) # ascii(substr(p_right, i, 1)));
    END LOOP;

    RETURN v_diff = 0;
END;
$$;

REVOKE ALL ON FUNCTION public.constant_time_equal(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.check_application_status(
    p_public_number TEXT,
    p_secret_code TEXT,
    p_salt TEXT
)
RETURNS TABLE (
    id UUID,
    public_number TEXT,
    status application_status_type,
    nickname TEXT,
    server_code server_code_type,
    category_name category_name_type,
    submitted_at TIMESTAMPTZ,
    reglement_accepted BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_app applications%ROWTYPE;
    v_hash TEXT;
    v_attempts INTEGER;
BEGIN
    IF p_salt IS NULL OR length(p_salt) < 16 OR p_secret_code IS NULL OR length(p_secret_code) = 0 THEN
        RETURN;
    END IF;

    SELECT * INTO v_app
    FROM applications
    WHERE applications.public_number = p_public_number
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    -- Code must exist, be generated, and not be expired.
    IF v_app.secret_code_hash = ''
       OR v_app.secret_code_expires_at IS NULL
       OR v_app.secret_code_expires_at <= NOW() THEN
        RETURN;
    END IF;

    IF v_app.secret_code_attempts >= v_app.secret_code_max_attempts THEN
        RETURN;
    END IF;

    v_hash := encode(digest(convert_to(p_secret_code || p_salt, 'UTF8'), 'sha256'), 'hex');

    IF NOT public.constant_time_equal(v_hash, v_app.secret_code_hash) THEN
        v_attempts := LEAST(v_app.secret_code_attempts + 1, v_app.secret_code_max_attempts);
        UPDATE applications
        SET secret_code_attempts = v_attempts,
            updated_at = NOW()
        WHERE applications.id = v_app.id;
        RETURN;
    END IF;

    -- A valid code can be reused to check the current status until it expires.
    -- secret_code_used records that the candidate has verified at least once.
    UPDATE applications
    SET secret_code_used = TRUE,
        updated_at = NOW()
    WHERE applications.id = v_app.id;

    RETURN QUERY
    SELECT
        a.id,
        a.public_number,
        a.status,
        a.applicant_nickname,
        s.code,
        c.name,
        a.submitted_at,
        a.reglement_accepted
    FROM applications a
    JOIN servers s ON s.id = a.server_id
    JOIN application_categories c ON c.id = a.category_id
    WHERE a.id = v_app.id;
END;
$$;

REVOKE ALL ON FUNCTION public.check_application_status(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_application_status(TEXT, TEXT, TEXT) TO service_role;
