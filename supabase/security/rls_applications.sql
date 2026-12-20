-- ============================================
-- Applications RLS
-- Candidates see only their own applications.
-- Staff see applications within their server/category scope.
-- All writes go through trusted server actions using service_role,
-- which enforces ownership, status transitions and validates fields.
-- ============================================
DROP POLICY IF EXISTS applications_select_accessible ON applications;
CREATE POLICY applications_select_accessible ON applications
    FOR SELECT TO authenticated
    USING (
        applicant_profile_id = auth.uid()
        OR public.is_staff_for_application(id)
    );
