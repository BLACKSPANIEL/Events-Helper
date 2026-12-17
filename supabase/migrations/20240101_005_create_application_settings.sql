-- ============================================
-- Application Settings Table
-- ============================================

-- Application settings - independent per (server, category) combination
-- This is the core table for enabling/disabling application intake
CREATE TABLE application_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES application_categories(id) ON DELETE CASCADE,
    
    -- Intake control
    is_open BOOLEAN DEFAULT TRUE,           -- Whether applications are being accepted
    close_reason TEXT,                        -- Reason for closing intake (nullable if open)
    close_message TEXT,                       -- Message shown to applicants when closed
    
    -- Timing
    open_date TIMESTAMPTZ,                    -- When intake opens (NULL = immediately)
    close_date TIMESTAMPTZ,                   -- When intake closes (NULL = indefinite)
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Unique constraint: ONE settings record per (server, category) combination
    UNIQUE(server_id, category_id)
);

-- Insert settings for all server/category combinations
-- Initially: Nevsky event_helper open, Baltyisky event_helper closed (as per requirements)
INSERT INTO application_settings (server_id, category_id, is_open)
SELECT s.id, a.id, TRUE
FROM servers s, application_categories a
WHERE s.code = 'nevsky' AND a.name = 'event_helper'
ON CONFLICT (server_id, category_id) DO NOTHING;

INSERT INTO application_settings (server_id, category_id, is_open)
SELECT s.id, a.id, FALSE
FROM servers s, application_categories a
WHERE s.code = 'baltyisky' AND a.name = 'event_helper'
ON CONFLICT (server_id, category_id) DO NOTHING;

-- Indexes for settings lookups
CREATE INDEX idx_application_settings_server ON application_settings(server_id);
CREATE INDEX idx_application_settings_category ON application_settings(category_id);
CREATE INDEX idx_application_settings_open ON application_settings(is_open);
CREATE INDEX idx_application_settings_composite ON application_settings(server_id, category_id);