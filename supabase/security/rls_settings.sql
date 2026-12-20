-- ============================================
-- Application Settings RLS
-- Intake settings are public information (needed by the apply page).
-- ============================================
DROP POLICY IF EXISTS settings_select_public ON application_settings;
CREATE POLICY settings_select_public ON application_settings
    FOR SELECT
    USING (true);
