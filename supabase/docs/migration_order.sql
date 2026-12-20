-- ============================================
-- Supabase Migration Order
-- ============================================
--
-- Important: Run migrations in this exact order to maintain
-- referential integrity and avoid cyclic dependencies.
--
-- Each migration filename follows the pattern: YYYYMMDD_NN_description.sql
--

-- Step 1: Extensions and base types
-- 20240101_001_create_enums.sql       -- Enums and pgcrypto extension

-- Step 2: Reference tables (lowest dependency)
-- 20240101_002_create_servers.sql     -- Game servers (Nevsky, Baltyisky)
-- 20240101_003_create_application_categories.sql  -- Application categories

-- Step 3: Core user and access control
-- 20240101_004_create_profiles.sql    -- User profiles with role system + triggers

-- Step 4: Application configuration
-- 20240101_005_create_application_settings.sql  -- Per-server/category intake settings

-- Step 5: Main application data
-- 20240101_006_create_applications.sql-- Main applications table with secure secret codes + public_number

-- Step 6: Application lifecycle tracking
-- 20240101_007_create_application_history.sql  -- Status change history

-- Step 7: Application answers and assignments
-- 20240101_008_create_application_answers.sql  -- Multi-form step answers
-- 20240101_009_create_application_assignments.sql  -- Checker assignments

-- Step 8: Internal staff tools
-- 20240101_010_create_application_comments.sql  -- Staff internal comments
-- 20240101_011_create_interviews.sql            -- Scheduled interviews

-- Step 9: Integration and tracking
-- 20240101_012_create_telegram_links.sql        -- Telegram user connections
-- 20240101_013_create_notifications.sql         -- Sent notifications

-- Step 10: Audit and security
-- 20240101_014_create_audit_logs.sql            -- Immutable administrative action log
-- 20240101_015_create_roles_permissions.sql     -- Roles and permissions tables

-- Step 11: Public number and rate limits
-- 20240101_016_add_public_number.sql            -- public_number NOT NULL, rate_limits table

-- Step 12: Discord links (PLAN ONLY - do not apply without separate confirmation)
-- supabase/docs/20240101_017_discord_links.sql -- discord_links, discord_link_codes (not in migrations/)

-- Step 13: Functions and triggers
-- (Run after all tables: supabase/functions/*.sql)

-- Step 14: Indexes and RLS
-- (Run after all tables: supabase/security/rls_*.sql)
-- Then: supabase/indexes.sql

-- ============================================
-- Post-Migration Steps:
-- ============================================

-- 1. Enable RLS on all tables:
--   ALTER TABLE table_name ENABLE ROW LEVEL SECURITY;
--
-- 2. Apply RLS policies from supabase/security/ directory
--
-- 3. Set environment variables:
--    - APP_SECRET_SALT: random string, min 16 chars (32+ recommended) for hash generation
--    - SUPABASE_SERVICE_ROLE_KEY: for admin operations
--
-- 4. Test RLS policies thoroughly before going live
--
-- 5. Verify no cyclic dependencies exist in foreign keys
