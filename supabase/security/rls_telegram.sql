-- ============================================
-- Telegram Links RLS
-- Users can read their own Telegram link only.
-- All writes go through service_role server actions.
-- ============================================
DROP POLICY IF EXISTS telegram_links_select_own ON telegram_links;
CREATE POLICY telegram_links_select_own ON telegram_links
    FOR SELECT TO authenticated
    USING (user_profile_id = auth.uid());
