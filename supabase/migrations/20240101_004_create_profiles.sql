-- ============================================
-- Profiles Table
-- ============================================

-- Profiles table - links to Supabase auth.users
-- Contains role information and access control
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
    role user_role_type NOT NULL DEFAULT 'observer',

    -- What servers/categories this user has explicit access to
    -- NULL means unrestricted (owner, main_admin)
    server_access server_code_type[],
    category_access category_name_type[],

    -- Personal details
    full_name TEXT,
    avatar_url TEXT,
    discord_tag TEXT,
    age_verified BOOLEAN DEFAULT FALSE,

    -- Audit and tracking
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for role-based queries
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_discord ON profiles(discord_tag);
-- GIN index for array lookups (postgres needs this for @> operator)
CREATE INDEX idx_profiles_server_access ON profiles USING GIN(server_access);
CREATE INDEX idx_profiles_category_access ON profiles USING GIN(category_access);

-- Create a profile row for every new auth user.
-- New users always start as observers and can never choose their own role.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO public.profiles (id, role, full_name, discord_tag)
    VALUES (
        NEW.id,
        'observer',
        NULLIF(COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'), ''),
        NULLIF(NEW.raw_user_meta_data ->> 'discord_tag', '')
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- Guard profile privilege fields. RLS prevents access to other rows for
-- regular users; this trigger is the second line of defence and also
-- protects against accidental over-broad policies.
CREATE OR REPLACE FUNCTION public.profiles_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_actor_role user_role_type;
BEGIN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
        RAISE EXCEPTION 'Profile id cannot be changed' USING ERRCODE = '42501';
    END IF;

    -- Service-role and background updates run without an auth.uid().
    IF auth.uid() IS NULL THEN
        NEW.updated_at := NOW();
        RETURN NEW;
    END IF;

    SELECT role INTO v_actor_role
    FROM public.profiles
    WHERE id = auth.uid();

    IF COALESCE(v_actor_role::text, '') = 'owner' THEN
        NEW.updated_at := NOW();
        RETURN NEW;
    END IF;

    IF v_actor_role = 'main_admin' THEN
        -- Main admins manage only lower-ranked roles. They cannot edit the
        -- owner or another main_admin, grant owner/main_admin, or change
        -- their own role.
        IF OLD.role = 'owner' THEN
            RAISE EXCEPTION 'Only the owner can modify the owner profile' USING ERRCODE = '42501';
        END IF;

        IF OLD.role = 'main_admin' AND OLD.id <> auth.uid() THEN
            RAISE EXCEPTION 'Main admins cannot modify other main_admin profiles'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.role IN ('owner', 'main_admin')
           AND NEW.role IS DISTINCT FROM OLD.role THEN
            RAISE EXCEPTION 'Main admins cannot grant owner or main_admin roles'
                USING ERRCODE = '42501';
        END IF;

        IF OLD.id = auth.uid() THEN
            IF NEW.role IS DISTINCT FROM OLD.role
               OR NEW.server_access IS DISTINCT FROM OLD.server_access
               OR NEW.category_access IS DISTINCT FROM OLD.category_access
               OR NEW.age_verified IS DISTINCT FROM OLD.age_verified THEN
                RAISE EXCEPTION 'Main admins cannot change their own protected fields'
                    USING ERRCODE = '42501';
            END IF;
        END IF;

        NEW.updated_at := NOW();
        RETURN NEW;
    END IF;

    -- Category heads, checkers and observers may edit only their own profile
    -- and never privilege-bearing fields.
    IF OLD.id <> auth.uid() THEN
        RAISE EXCEPTION 'You can only update your own profile' USING ERRCODE = '42501';
    END IF;

    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.server_access IS DISTINCT FROM OLD.server_access
       OR NEW.category_access IS DISTINCT FROM OLD.category_access
       OR NEW.age_verified IS DISTINCT FROM OLD.age_verified THEN
        RAISE EXCEPTION 'You cannot change protected profile fields' USING ERRCODE = '42501';
    END IF;

    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_before_update ON public.profiles;
CREATE TRIGGER trg_profiles_before_update
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.profiles_before_update();
