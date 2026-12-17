-- ============================================
-- Application Assignments Table
-- ============================================

-- Assigns checkers to applications
-- A checker can only see and manage their assigned applications
CREATE TABLE application_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    
    -- The checker (profile)
    checker_profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    
    -- Assignment details
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    assigned_by UUID REFERENCES profiles(id) ON DELETE SET NULL, -- Who assigned
    
    -- Status-specific notes
    notes TEXT, -- Internal notes about this assignment
    
    -- Unique constraint: One checker per application
    UNIQUE(application_id)
);

-- Indexes for assignment queries
CREATE INDEX idx_application_assignments_app_id ON application_assignments(application_id);
CREATE INDEX idx_application_assignments_checker ON application_assignments(checker_profile_id);