-- Servers RLS
CREATE POLICY "servers_select_active" ON servers FOR SELECT USING (is_active = TRUE);
CREATE POLICY "servers_all_staff" ON servers FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin'))
);