-- ============================================
-- Notifications RLS
-- A user may read only their own notifications and mark them as read.
-- Creating notifications is service_role-only.
-- ============================================
DROP POLICY IF EXISTS notifications_select_own ON notifications;
CREATE POLICY notifications_select_own ON notifications
    FOR SELECT TO authenticated
    USING (user_profile_id = auth.uid());

DROP POLICY IF EXISTS notifications_update_own ON notifications;
CREATE POLICY notifications_update_own ON notifications
    FOR UPDATE TO authenticated
    USING (user_profile_id = auth.uid())
    WITH CHECK (user_profile_id = auth.uid());
