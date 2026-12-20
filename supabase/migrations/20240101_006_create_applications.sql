-- ============================================
-- Applications Table
-- ============================================

CREATE SEQUENCE IF NOT EXISTS application_public_number_seq START 1;

-- Main application table - stores all applicant data.
-- Secret codes are stored only as sha256(token + salt).
CREATE TABLE applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Public identifier: RP-YYYY-NNNNNN, generated atomically by the database
    public_number TEXT NOT NULL UNIQUE
        DEFAULT ('RP-' || to_char(CURRENT_DATE, 'YYYY') || '-' ||
                 lpad(nextval('application_public_number_seq')::text, 6, '0')),

    -- Foreign keys
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE RESTRICT,
    category_id UUID NOT NULL REFERENCES application_categories(id) ON DELETE RESTRICT,
    applicant_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,

    -- Status tracking
    status application_status_type NOT NULL DEFAULT 'draft',

    -- Applicant information (from form steps)
    applicant_nickname TEXT NOT NULL,
    applicant_static_id TEXT,
    applicant_discord TEXT,
    applicant_age INTEGER,

    -- Consent and agreements
    reglement_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    reglement_version TEXT,
    data_consent BOOLEAN NOT NULL DEFAULT FALSE,

    -- SECRET CODE HANDLING (SECURE)
    secret_code_hash TEXT NOT NULL DEFAULT '',
    secret_code_used BOOLEAN NOT NULL DEFAULT FALSE,
    secret_code_attempts INTEGER NOT NULL DEFAULT 0,
    secret_code_expires_at TIMESTAMPTZ,
    secret_code_max_attempts INTEGER NOT NULL DEFAULT 3,

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    submitted_at TIMESTAMPTZ,

    -- Constraints
    CONSTRAINT valid_public_number CHECK (public_number ~ '^RP-[0-9]{4}-[0-9]{6}$'),
    CONSTRAINT valid_age CHECK (applicant_age IS NULL OR (applicant_age BETWEEN 18 AND 99)),
    CONSTRAINT valid_secret_code_attempts CHECK (
        secret_code_attempts >= 0 AND secret_code_max_attempts > 0
    ),
    -- The same Static ID cannot be reused within one game server.
    CONSTRAINT unique_static_id_per_server UNIQUE (applicant_static_id, server_id)
);

-- Indexes for application lookups
CREATE INDEX idx_applications_server_id ON applications(server_id);
CREATE INDEX idx_applications_category_id ON applications(category_id);
CREATE INDEX idx_applications_status ON applications(status);
CREATE INDEX idx_applications_nickname ON applications(applicant_nickname);
CREATE INDEX idx_applications_static_id ON applications(applicant_static_id);
CREATE INDEX idx_applications_created_at ON applications(created_at DESC);
CREATE INDEX idx_applications_public_number ON applications(public_number);
CREATE INDEX idx_applications_applicant_profile_id ON applications(applicant_profile_id);
