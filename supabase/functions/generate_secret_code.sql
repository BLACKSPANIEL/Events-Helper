-- ============================================
-- Generate one-time secret code for an application
-- Only callable by service_role. The salt comes from APP_SECRET_SALT env
-- and is passed by trusted server code; it is never stored in the database.
-- ============================================
CREATE OR REPLACE FUNCTION public.generate_application_secret_code(
    p_application_id UUID,
    p_actor_id UUID,
    p_salt TEXT
)
RETURNS TABLE (
    secret_code TEXT,
    expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_app applications%ROWTYPE;
    v_actor profiles%ROWTYPE;
    v_code TEXT;
    v_expires TIMESTAMPTZ;
BEGIN
    IF p_salt IS NULL OR length(p_salt) < 16 THEN
        RAISE EXCEPTION 'APP_SECRET_SALT is not configured or too short' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_app
    FROM applications
    WHERE id = p_application_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Application not found' USING ERRCODE = 'P0002';
    END IF;

    SELECT * INTO v_actor
    FROM profiles
    WHERE id = p_actor_id;

    IF v_actor.id IS NULL THEN
        RAISE EXCEPTION 'Actor profile not found' USING ERRCODE = '42501';
    END IF;

    IF NOT (
        v_actor.role IN ('owner', 'main_admin')
        OR v_app.applicant_profile_id = p_actor_id
    ) THEN
        RAISE EXCEPTION 'Not allowed to generate a secret code for this application'
            USING ERRCODE = '42501';
    END IF;

    IF v_app.status <> 'draft' THEN
        RAISE EXCEPTION 'Secret code can only be generated for a draft application'
            USING ERRCODE = '22023';
    END IF;

    v_code := encode(gen_random_bytes(32), 'hex');
    v_expires := NOW() + INTERVAL '24 hours';

    UPDATE applications
    SET secret_code_hash = encode(digest(convert_to(v_code || p_salt, 'UTF8'), 'sha256'), 'hex'),
        secret_code_used = FALSE,
        secret_code_attempts = 0,
        secret_code_expires_at = v_expires,
        updated_at = NOW()
    WHERE id = p_application_id;

    RETURN QUERY SELECT v_code, v_expires;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_application_secret_code(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_application_secret_code(UUID, UUID, TEXT) TO service_role;

-- ============================================
-- Atomically submit an application: locks the draft, checks consent, creates
-- the one-time code and moves status to submitted in a single transaction.
-- Only callable by service_role; salt is supplied by trusted server code.
-- ============================================
CREATE OR REPLACE FUNCTION public.submit_application(
    p_application_id UUID,
    p_actor_id UUID,
    p_salt TEXT
)
RETURNS TABLE (
    secret_code TEXT,
    expires_at TIMESTAMPTZ,
    application_id UUID,
    public_number TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_app applications%ROWTYPE;
    v_code TEXT;
    v_expires TIMESTAMPTZ;
    v_now TIMESTAMPTZ := NOW();
BEGIN
    IF p_salt IS NULL OR length(p_salt) < 16 THEN
        RAISE EXCEPTION 'APP_SECRET_SALT is not configured or too short' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_app
    FROM applications
    WHERE id = p_application_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Application not found' USING ERRCODE = 'P0002';
    END IF;

    IF p_actor_id IS NULL
       OR v_app.applicant_profile_id IS NULL
       OR v_app.applicant_profile_id <> p_actor_id THEN
        RAISE EXCEPTION 'Only the applicant can submit this application' USING ERRCODE = '42501';
    END IF;

    IF v_app.status <> 'draft' THEN
        RAISE EXCEPTION 'Application is not a draft' USING ERRCODE = '22023';
    END IF;

    IF NOT v_app.reglement_accepted OR NOT v_app.data_consent THEN
        RAISE EXCEPTION 'Consent to regulations and data processing is required'
            USING ERRCODE = '22023';
    END IF;

    v_code := encode(gen_random_bytes(32), 'hex');
    v_expires := v_now + INTERVAL '24 hours';

    UPDATE applications
    SET secret_code_hash = encode(digest(convert_to(v_code || p_salt, 'UTF8'), 'sha256'), 'hex'),
        secret_code_used = FALSE,
        secret_code_attempts = 0,
        secret_code_expires_at = v_expires,
        status = 'submitted',
        submitted_at = v_now,
        updated_at = v_now
    WHERE id = p_application_id;

    RETURN QUERY
    SELECT v_code, v_expires, v_app.id, v_app.public_number;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_application(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_application(UUID, UUID, TEXT) TO service_role;
