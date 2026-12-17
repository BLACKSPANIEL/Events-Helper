-- Application Answers RLS
CREATE POLICY "answers_select_own" ON application_answers FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications app WHERE app.id = application_id AND app.applicant_profile_id = auth.uid())
);
CREATE POLICY "answers_select_staff" ON application_answers FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','checker'))
);
CREATE POLICY "answers_insert_staff" ON application_answers FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin'))
);