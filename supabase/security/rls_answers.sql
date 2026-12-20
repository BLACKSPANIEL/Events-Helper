-- ============================================
-- Application Answers RLS
-- Visible to the applicant and to staff with scope access.
-- Writes only via server actions (service_role).
-- ============================================
DROP POLICY IF EXISTS answers_select_accessible ON application_answers;
CREATE POLICY answers_select_accessible ON application_answers
    FOR SELECT TO authenticated
    USING (
        public.is_application_owner(application_id)
        OR public.is_staff_for_application(application_id)
    );
