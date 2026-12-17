-- ============================================
-- Applications Table
-- ============================================

-- Main application table - stores all applicant data
-- Critical: secret codes are NEVER stored in plaintext after creation
CREATE TABLE applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Foreign keys
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE RESTRICT,
    category_id UUID NOT NULL REFERENCES application_categories(id) ON DELETE RESTRICT,
    applicant_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL, -- Optional: linked to registered user
    
    -- Status tracking
    status application_status_type NOT NULL DEFAULT 'new',
    
    -- Applicant information (from form steps)
    applicant_nickname TEXT NOT NULL,          -- Игровой ник
    applicant_static_id TEXT UNIQUE,           -- Static ID, must be unique across project
    applicant_discord TEXT,                    -- Discord tag
    applicant_age INTEGER,                     -- Age (validated against reglement)
    
    -- Consent and agreements
    reglement_accepted BOOLEAN DEFAULT FALSE,  -- Confirmation that reglement was read
    reglement_version TEXT,                    -- Version of reglement agreed to
    data_consent BOOLEAN DEFAULT FALSE,        -- Consent for data processing
    
    -- SECRET CODE HANDLING (SECURE)
    -- The secret code shown to user ONE TIME during application submission
    -- Never stored as plaintext after initial creation if possible, 
    -- but we store the hash for verification
    -- The actual token is shown to user once, they must save it
    -- We store: secret_code_hash = sha256(token + salt)
    -- And we also store a used_flag to prevent replay attacks
    secret_code_hash TEXT NOT NULL,            -- sha256(token + env_salt)
    secret_code_used BOOLEAN DEFAULT FALSE,    -- Whether this code was already used to check status
    secret_code_attempts INTEGER DEFAULT 0,    -- Number of verification attempts
    secret_code_max_attempts INTEGER DEFAULT 3,-- Max allowed attempts
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    submitted_at TIMESTAMPTZ,                  -- When the application was submitted
    
    -- Constraints
    CONSTRAINT valid_age CHECK (
        -- Age validation is done via form + reglement acceptance
        -- No automatic 18+ CHECK - follows reglement requirements
        (applicant_age IS NULL) OR (applicant_age >= 18)
    ),
    CONSTRAINT unique_static_id_per_server UNIQUE (applicant_static_id, server_id, category_id)
);

-- Indexes for application lookups
CREATE INDEX idx_applications_server_id ON applications(server_id);
CREATE INDEX idx_applications_category_id ON applications(category_id);
CREATE INDEX idx_applications_status ON applications(status);
CREATE INDEX idx_applications_nickname ON applications(applicant_nickname);
CREATE INDEX idx_applications_static_id ON applications(applicant_static_id);
CREATE INDEX idx_applications_created_at ON applications(created_at DESC);
CREATE INDEX idx_applications_secret_hash ON applications(secret_code_hash);