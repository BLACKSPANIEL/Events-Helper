-- Application Assignments RLS
CREATE POLICY "assignments_select_checker" ON application_assignments FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role = 'checker' AND checker_profile_id = auth.uid())
);
CREATE POLICY "assignments_all_staff" ON application_assignments FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','category_head'))
);