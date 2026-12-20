-- ============================================
-- Public numbers and submission rate limits
-- ============================================

-- Add notification type for role changes on databases created before it existed.
ALTER TYPE notification_type_type ADD VALUE IF NOT EXISTS 'role_change';
ALTER TYPE notification_type_type ADD VALUE IF NOT EXISTS 'interview_cancelled';

-- Public number sequence. Migrations 006 already creates it for fresh installs.
CREATE SEQUENCE IF NOT EXISTS application_public_number_seq START 1;

-- Backfill any legacy rows, then make the database generate the number so
-- concurrent submissions can never collide.
UPDATE applications
SET public_number = 'RP-' || to_char(CURRENT_DATE, 'YYYY') || '-' ||
                    lpad(nextval('application_public_number_seq')::text, 6, '0')
WHERE public_number IS NULL;

ALTER TABLE applications
    ALTER COLUMN public_number SET DEFAULT
        ('RP-' || to_char(CURRENT_DATE, 'YYYY') || '-' ||
         lpad(nextval('application_public_number_seq')::text, 6, '0'));

ALTER TABLE applications ALTER COLUMN public_number SET NOT NULL;

-- One active application per applicant/server/category. Drafts without an
-- applicant_profile_id (guest drafts, if any) are not constrained.
CREATE UNIQUE INDEX IF NOT EXISTS idx_applications_one_active_per_server_category
    ON applications(applicant_profile_id, server_id, category_id)
    WHERE applicant_profile_id IS NOT NULL
      AND status IN ('draft', 'submitted', 'under_review', 'needs_info', 'interview_invited');

-- Simple persistent rate-limit bucket per IP + application public number.
-- Only trusted server code (service_role) reads or writes this table.
CREATE TABLE IF NOT EXISTS rate_limits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ip TEXT NOT NULL,
    public_number TEXT NOT NULL DEFAULT '',
    attempts_count INTEGER NOT NULL DEFAULT 0 CHECK (attempts_count >= 0),
    last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT rate_limits_ip_public_number_key UNIQUE (ip, public_number)
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_ip_public_number
    ON rate_limits(ip, public_number);

ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rate_limits_service_only ON rate_limits;
CREATE POLICY rate_limits_service_only ON rate_limits
    FOR ALL
    USING (false)
    WITH CHECK (false);

-- Atomic bucket consume: returns allowed=false and retry_after seconds when
-- the limit is reached inside the current window. Service-role only.
CREATE OR REPLACE FUNCTION public.consume_rate_limit(
    p_ip TEXT,
    p_bucket TEXT,
    p_limit INTEGER,
    p_window_seconds INTEGER
)
RETURNS TABLE (allowed BOOLEAN, retry_after INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_now TIMESTAMPTZ := NOW();
    v_row rate_limits%ROWTYPE;
    v_window INTERVAL := make_interval(secs => p_window_seconds);
BEGIN
    INSERT INTO rate_limits (ip, public_number, attempts_count, last_attempt_at)
    VALUES (p_ip, p_bucket, 0, v_now)
    ON CONFLICT (ip, public_number) DO NOTHING;

    SELECT * INTO v_row
    FROM rate_limits
    WHERE ip = p_ip AND public_number = p_bucket
    FOR UPDATE;

    IF v_row.last_attempt_at + v_window <= v_now THEN
        UPDATE rate_limits
        SET attempts_count = 1, last_attempt_at = v_now
        WHERE id = v_row.id;
        RETURN QUERY SELECT TRUE, 0;
        RETURN;
    END IF;

    IF v_row.attempts_count >= p_limit THEN
        RETURN QUERY
        SELECT FALSE,
               GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_row.last_attempt_at + v_window - v_now)))::INTEGER);
        RETURN;
    END IF;

    UPDATE rate_limits
    SET attempts_count = v_row.attempts_count + 1, last_attempt_at = v_now
    WHERE id = v_row.id;

    RETURN QUERY SELECT TRUE, 0;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, TEXT, INTEGER, INTEGER) TO service_role;
