-- ============================================
-- Application History Table
-- ============================================

-- Tracks ALL status changes and administrative actions on applications
CREATE TABLE application_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    
    -- Status change details
    old_status application_status_type,
    new_status application_status_type NOT NULL,
    
    -- Who made the change
    changed_by UUID REFERENCES profiles(id) ON DELETE SET NULL, -- NULL for system actions
    
    -- Change reason (optional)
    change_reason TEXT,
    
    -- Additional context
    -- e.g., "interview_assigned", "notified_telegram", etc.
    change_context TEXT DEFAULT 'status_change',
    
    -- Timestamp
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for history queries
CREATE INDEX idx_application_history_app_id ON application_history(application_id);
CREATE INDEX idx_application_history_status_old_new ON application_history(old_status, new_status);
CREATE INDEX idx_application_history_changed_by ON application_history(changed_by);
CREATE INDEX idx_application_history_created_at ON application_history(created_at DESC);
CREATE INDEX idx_application_history_context ON application_history(change_context);