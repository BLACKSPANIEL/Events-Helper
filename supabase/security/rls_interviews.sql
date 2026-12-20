-- ============================================
-- Interviews RLS
-- Staff with scope access may read interviews. Candidates receive their
-- interview schedule through sanitized server actions (service_role),
-- because interviews contain internal notes that must not leak via PostgREST.
-- Writes only via service_role server actions.
-- ============================================
DROP POLICY IF EXISTS interviews_select_staff_scoped ON interviews;
CREATE POLICY interviews_select_staff_scoped ON interviews
    FOR SELECT TO authenticated
    USING (public.is_staff_for_application(application_id));
