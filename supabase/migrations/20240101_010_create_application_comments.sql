-- ============================================
-- Application Comments Table
-- ============================================

-- Internal comments visible ONLY to staff (checkers, admins, owners)
-- Candidates MUST NOT have access to these via RLS or API
CREATE TABLE application_comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    
    -- The commenter (profile)
    commented_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    
    -- Comment content
    comment_text TEXT NOT NULL,
    comment_type TEXT DEFAULT 'internal', -- 'internal', 'system', 'admin'
    
    -- Visibility: who can see this comment
    -- 'staff_only' means only profiles with appropriate roles
    visibility TEXT DEFAULT 'staff_only',
    
    -- Timestamp
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for comment queries
CREATE INDEX idx_application_comments_app_id ON application_comments(application_id);
CREATE INDEX idx_application_comments_by ON application_comments(commented_by);
CREATE INDEX idx_application_comments_visibility ON application_comments(visibility);