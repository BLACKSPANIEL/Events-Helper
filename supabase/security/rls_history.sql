-- Application History RLS
CREATE POLICY "history_select_own" ON application_history FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications app WHERE app.id = application_id AND app.applicant_profile_id = auth.uid())
);
CREATE POLICY "history_select_staff" ON application_history FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','checker'))
);