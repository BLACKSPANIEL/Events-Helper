-- Applications RLS - Critical security policies

-- Staff can view all applications
CREATE POLICY "applications_select_staff" ON applications FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','category_head','checker'))
);

-- Staff can insert applications
CREATE POLICY "applications_insert_staff" ON applications FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin'))
);

-- Staff can update application status
CREATE POLICY "applications_update_staff" ON applications FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','checker'))
) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','checker'))
);