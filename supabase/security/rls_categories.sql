-- Categories RLS
CREATE POLICY "categories_select_active" ON application_categories FOR SELECT USING (is_active = TRUE);
CREATE POLICY "categories_all_staff" ON application_categories FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin'))
);