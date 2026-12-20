-- ============================================
-- Audit Logs RLS
-- Read-only for owner and main_admin; immutable for everyone via API.
-- ============================================
DROP POLICY IF EXISTS audit_select_admins ON audit_logs;
CREATE POLICY audit_select_admins ON audit_logs
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('owner', 'main_admin'));
