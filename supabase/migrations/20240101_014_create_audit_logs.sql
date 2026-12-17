-- ============================================
-- Audit Logs Table
-- ============================================

-- CRITICAL: Records ALL administrative actions
-- Regular staff must NOT be able to modify or delete these records
-- Only owner and main_admin have full access

-- Audit log structure - immutable history of system changes
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- What action was performed
    action TEXT NOT NULL, -- 'application_created', 'status_changed', 'setting_toggled', 
                         -- 'user_role_changed', 'application_approved', 'interview_scheduled',
                         -- 'category_closed', 'intake_opened', 'intake_closed'
    
    -- What entity was affected
    entity_type TEXT NOT NULL, -- 'application', 'profile', 'setting', 'category', 'server'
    entity_id UUID,          -- The ID of the affected entity (NULL for system-wide actions)
    
    -- Who performed the action (REQUIRED - must be a profile)
    performed_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    
    -- Detailed changes (JSON for flexibility)
    -- Example: { "old_status": "new", "new_status": "considering", "field": "age", "old_value": 20 }
    details JSONB DEFAULT '{}' NOT NULL,
    
    -- Security: IP address and user agent for debugging
    ip_address INET,
    user_agent TEXT,
    
    -- Timestamp - always recorded
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Very important: RLS on audit_logs - staff can READ, but NOT INSERT/UPDATE/DELETE via API
-- INSERT is ONLY allowed via trusted server-side functions or direct DB migration scripts
-- The frontend MUST NOT have INSERT permission on audit_logs

-- Indexes for audit queries (critical for investigation)
CREATE INDEX idx_audit_logs_performed_by ON audit_logs(performed_by);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_details ON audit_logs USING GIN(details);

-- Partial index for quick admin checks: "show me all changes by this user"
CREATE INDEX idx_audit_logs_user_recent ON audit_logs(performed_by, created_at DESC)
WHERE created_at >= NOW() - INTERVAL '30 days';