-- ============================================
-- Application Assignments RLS
-- A checker sees their own assignment; owner/main_admin/category_head
-- within scope see assignments for accessible applications.
-- Writes only via service_role server actions.
-- ============================================
DROP POLICY IF EXISTS assignments_select_scoped ON application_assignments;
CREATE POLICY assignments_select_scoped ON application_assignments
    FOR SELECT TO authenticated
    USING (
        public.is_staff_for_application(application_id)
        AND (
            checker_profile_id = auth.uid()
            OR public.get_current_user_role() IN ('owner', 'main_admin', 'category_head')
        )
    );
