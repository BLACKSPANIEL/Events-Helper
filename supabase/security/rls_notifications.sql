-- Notifications RLS
CREATE POLICY "notifications_select_own" ON notifications FOR SELECT USING (user_profile_id = auth.uid());
CREATE POLICY "notifications_all_staff" ON notifications FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin'))
);