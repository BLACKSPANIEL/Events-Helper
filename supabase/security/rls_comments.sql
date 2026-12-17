-- Application Comments RLS (internal staff comments - candidates MUST NOT see)
CREATE POLICY "comments_select_staff" ON application_comments FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','category_head','checker'))
);
CREATE POLICY "comments_insert_staff" ON application_comments FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin','category_head','checker'))
);