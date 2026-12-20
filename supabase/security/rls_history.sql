-- ============================================
-- Application History RLS
-- Visible to the applicant and to staff with scope access.
-- Immutable: written only via trusted server code.
-- ============================================
DROP POLICY IF EXISTS history_select_accessible ON application_history;
CREATE POLICY history_select_accessible ON application_history
    FOR SELECT TO authenticated
    USING (
        public.is_application_owner(application_id)
        OR public.is_staff_for_application(application_id)
    );
