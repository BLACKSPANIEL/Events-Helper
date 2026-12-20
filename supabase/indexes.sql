-- ============================================
-- Supabase Indexes
-- ============================================
--
-- Create indexes AFTER all tables and RLS policies are in place.
-- Some indexes may be optimized based on actual query patterns.
--
-- Comment: security/functions/indexes are NOT part of migrations/ and are applied separately
-- in the order: functions/*.sql -> security/rls_*.sql -> indexes.sql

-- Applications indexes (critical for performance and RLS)
CREATE INDEX IF NOT EXISTS idx_applications_server_category_status
ON applications(server_id, category_id, status);

CREATE INDEX IF NOT EXISTS idx_applications_public_number
ON applications(public_number);

CREATE INDEX IF NOT EXISTS idx_applications_static_unique
ON applications(applicant_static_id)
WHERE applicant_static_id IS NOT NULL;

-- Profiles indexes for role-based queries
CREATE INDEX IF NOT EXISTS idx_profiles_role_access
ON profiles(role)
INCLUDE (server_access, category_access);

-- Application settings composite index
CREATE INDEX IF NOT EXISTS idx_application_settings_server_category
ON application_settings(server_id, category_id);

-- History indexes for tracking
CREATE INDEX IF NOT EXISTS idx_application_history_app_date
ON application_history(application_id, created_at DESC);

-- Interviews indexes
CREATE INDEX IF NOT EXISTS idx_interviews_scheduled_status
ON interviews(scheduled_at, status)
WHERE scheduled_at IS NOT NULL;

-- Notifications indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_read
ON notifications(user_profile_id, is_read)
WHERE user_profile_id IS NOT NULL;

-- Audit logs index for common investigation queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_investigation
ON audit_logs(performed_by, created_at DESC)
INCLUDE (action, entity_type, entity_id);

-- Telegram links indexes
CREATE INDEX IF NOT EXISTS idx_telegram_user_active
ON telegram_links(user_profile_id, is_active);

-- Roles permissions index
CREATE INDEX IF NOT EXISTS idx_permissions_role_resource
ON permissions(role_id, resource, action);

-- Rate limits index
CREATE INDEX IF NOT EXISTS idx_rate_limits_ip_public
ON rate_limits(ip, public_number);
