-- Interviews RLS
CREATE POLICY "interviews_select_own" ON interviews FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications app WHERE app.id = application_id AND app.applicant_profile_id = auth.uid())
);
CREATE POLICY "interviews_all_staff" ON interviews FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','category_head'))
);