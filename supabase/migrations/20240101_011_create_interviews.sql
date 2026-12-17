-- ============================================
-- Interviews Table
-- ============================================

-- Scheduled interviews for approved candidates
CREATE TABLE interviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    
    -- Assigned checker
    assigned_to UUID REFERENCES profiles(id) ON DELETE SET NULL,
    
    -- Interview details
    scheduled_at TIMESTAMPTZ,          -- When the interview happens
    duration_minutes INTEGER DEFAULT 30, -- Expected duration
    
    -- Interview status
    status interview_status_type NOT NULL DEFAULT 'pending', -- 'pending', 'completed', 'cancelled'
    
    -- Results and notes
    outcome_text TEXT,                 -- 'approved', 'rejected', 'needs_review'
    interview_notes TEXT,              -- Internal notes from the interview
    
    -- Created by (who scheduled)
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for interview queries
CREATE INDEX idx_interviews_application_id ON interviews(application_id);
CREATE INDEX idx_interviews_assigned_to ON interviews(assigned_to);
CREATE INDEX idx_interviews_status ON interviews(status);
CREATE INDEX idx_interviews_scheduled ON interviews(scheduled_at);