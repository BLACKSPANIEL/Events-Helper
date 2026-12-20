-- ============================================
-- Application Categories RLS
-- Public catalogue is readable; writes only via server-side service_role.
-- ============================================
DROP POLICY IF EXISTS categories_select_public ON application_categories;
CREATE POLICY categories_select_public ON application_categories
    FOR SELECT
    USING (true);
