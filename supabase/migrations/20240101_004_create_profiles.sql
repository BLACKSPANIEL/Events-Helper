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
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints to prevent unauthorized self-modification
    CONSTRAINT no_self_role_change CHECK (
        -- This is enforced via RLS, not DB constraint, to allow role changes by admins
        TRUE
    )
);

-- Indexes for role-based queries
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_discord ON profiles(discord_tag);
-- GIN index for array lookups (postgres needs this for @> operator)
CREATE INDEX idx_profiles_server_access USING GIN(server_access);
CREATE INDEX idx_profiles_category_access USING GIN(category_access);