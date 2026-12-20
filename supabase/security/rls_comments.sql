-- ============================================
-- Application Comments RLS
-- Internal staff notes: visible only to staff with scope access.
-- Candidates and observers must never see these rows.
-- ============================================
DROP POLICY IF EXISTS comments_select_staff_scoped ON application_comments;
CREATE POLICY comments_select_staff_scoped ON application_comments
    FOR SELECT TO authenticated
    USING (public.is_staff_for_application(application_id));
