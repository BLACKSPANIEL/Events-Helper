-- Audit Logs RLS - Most restrictive table
-- Staff can READ audit logs for investigation
-- NO INSERT/UPDATE/DELETE permissions for client users

CREATE POLICY "auditlogs_select_staff" ON audit_logs FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin'))
);

-- No INSERT policy for anon/authenticated users - inserts only via server-side triggers/functions
-- No UPDATE/DELETE policies - table is append-only

-- The table design ensures:
-- 1. Only INSERT is allowed at the policy level (none granted to clients)
-- 2. The application layer handles all inserts via trusted functions
-- 3. The table is never modified after insertion (enforced by application code + DB grants)