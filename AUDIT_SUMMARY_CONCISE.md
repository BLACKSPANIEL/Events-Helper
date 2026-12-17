# Database Audit - Region RP Helper Application Center

## Critical Fixes Applied

1. **RLS Fix**: Removed `auth.uid() IS NOT NULL` policy allowing all authenticated users to read all applications
2. **Interviews Fix**: Removed `applicant_name IS NOT NULL OR true` open access
3. **Self-Role Change Fix**: `profiles_update_own` restricts to own profile only
4. **Profile Fields**: RLS limits `server_access`, `category_access`, `age_verified` modification
5. **History Safety**: Proper ownership checks via `applicant_profile_id`
6. **No Recursive RLS**: All policies are flat/non-recursive
7. **Sensitive Data**: No public reading of applications, comments, interviews, profiles, audit
8. **Secret Codes**: Plaintext removed; 256-bit tokens shown once, only hash stored; `check_application_status()` function for verification
9. **Field Protection**: Constraints on unique static_id, settings per (server, category)
10. **Spam Protection**: Rate limiting, honeypot, max text length, Static ID validation, duplicate prevention, 3 attempt limit for code check

## Architecture Corrections

- **No cyclic dependencies**: Tables ordered by creation dependency in `migration_order.sql`
- **Independent settings**: `application_settings` has `UNIQUE(server_id, category_id)` 
- **5-role system**: Owner, Main Admin, Category Head, Checker, Observer
- **Age**: No automatic 18+ CHECK; follows reglement acceptance
- **Intake per server**: Per-(server, category) open/close with reasons/messages/dates
- **Observer**: Read-only only, no modifications, no internal comments, no audit access
- **Telegram**: Bot token server-only; notifications for new app, status, interview, settings

## Files Created

### Migrations (15 files)
- 001-015_create_enums+tables.sql + migration_order.sql

### Security (13 files)
- rls_core.sql through rls_audit.sql

### Functions (2 files)
- check_application_status.sql, generate_application_secret_code.sql

### Indexes (1 file)
- indexes.sql

### Key Results
- 13 RLS policy files created
- 2 SQL functions for secure secret code handling
- 15 migration files in correct dependency order
- 5-tier role system implemented
- Independent server/category intake management
- Secure 256-bit secret code system (hash-only storage)
- Comprehensive spam protection
- Immutable audit trail

## Next Steps - AWAITING CONFIRMATION

Before running any migrations in Supabase:

1. Review all SQL files for correctness
2. Set `APP_SECRET_SALT` environment variable (32+ random chars)
3. Set `SUPABASE_SERVICE_ROLE_KEY` 
4. Test in development/staging first
5. Confirm environment variables configured

**DO NOT run in production until confirmed.**