-- Application Settings RLS
CREATE POLICY "settings_select_all" ON application_settings FOR SELECT USING (TRUE);
CREATE POLICY "settings_update_staff" ON application_settings FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','category_head'))
) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','category_head'))
);