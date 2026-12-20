-- ============================================
-- Servers RLS
-- Public catalogue is readable; writes only via server-side service_role.
-- ============================================
DROP POLICY IF EXISTS servers_select_public ON servers;
CREATE POLICY servers_select_public ON servers
    FOR SELECT
    USING (true);
