-- Telegram Links RLS
CREATE POLICY "telegram_select_own" ON telegram_links FOR SELECT USING (user_profile_id = auth.uid());
CREATE POLICY "telegram_select_staff" ON telegram_links FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles u WHERE u.id = auth.uid() AND u.role IN ('owner','main_admin'))
);