-- ============================================
-- Core RLS: helpers, profiles, roles, permissions
-- ============================================

-- Security-definer helpers avoid recursive RLS on profiles/applications.
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS user_role_type
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_application_owner(p_application_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.applications a
        WHERE a.id = p_application_id
          AND a.applicant_profile_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.is_staff_for_application(p_application_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.applications a
        JOIN public.servers s ON s.id = a.server_id
        JOIN public.application_categories c ON c.id = a.category_id
        JOIN public.profiles p ON p.id = auth.uid()
        WHERE a.id = p_application_id
          AND (
              p.role IN ('owner', 'main_admin')
              OR (
                  p.role = 'category_head'
                  AND s.code = ANY(COALESCE(p.server_access, '{}'::server_code_type[]))
                  AND c.name = ANY(COALESCE(p.category_access, '{}'::category_name_type[]))
              )
              OR (
                  p.role = 'checker'
                  AND s.code = ANY(COALESCE(p.server_access, '{}'::server_code_type[]))
              )
          )
    );
$$;

REVOKE ALL ON FUNCTION public.get_current_user_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_application_owner(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_staff_for_application(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_application_owner(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff_for_application(UUID) TO authenticated;

-- Enable RLS on every application table.
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE servers ENABLE ROW LEVEL SECURITY;
ALTER TABLE application_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE application_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE application_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE application_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE application_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE application_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE telegram_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;

-- Drop any legacy policies from earlier untrusted versions.
DROP POLICY IF EXISTS profiles_select_own ON profiles;
DROP POLICY IF EXISTS profiles_select_staff ON profiles;
DROP POLICY IF EXISTS profiles_update_own ON profiles;
DROP POLICY IF EXISTS profiles_update_staff ON profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON profiles;

CREATE POLICY profiles_select_own ON profiles
    FOR SELECT TO authenticated
    USING (id = auth.uid());

CREATE POLICY profiles_select_staff ON profiles
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('owner', 'main_admin', 'category_head', 'checker'));

CREATE POLICY profiles_update_own ON profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update_staff ON profiles
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('owner', 'main_admin'))
    WITH CHECK (public.get_current_user_role() IN ('owner', 'main_admin'));

-- Roles/permissions are readable by authenticated users, written only by
-- service_role through server actions.
DROP POLICY IF EXISTS roles_select_authenticated ON roles;
CREATE POLICY roles_select_authenticated ON roles
    FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS permissions_select_authenticated ON permissions;
CREATE POLICY permissions_select_authenticated ON permissions
    FOR SELECT TO authenticated
    USING (true);
