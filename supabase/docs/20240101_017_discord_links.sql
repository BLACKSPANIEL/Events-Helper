-- ============================================
-- Discord Links (Stage D — PLAN ONLY)
-- Не применять в production без отдельного согласования.
-- ============================================
-- Коды привязки хранятся только как sha256(code + APP_SECRET_SALT).
-- Сам код показывается пользователю один раз и не сохраняется в БД.
-- Связка Discord ↔ профиль создаётся только через service_role
-- после проверки подписи Discord interactions.

CREATE TABLE IF NOT EXISTS discord_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
    discord_user_id TEXT NOT NULL UNIQUE,
    discord_username TEXT,
    guild_id TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    linked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_notification_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT discord_links_user_id_not_blank CHECK (length(trim(discord_user_id)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_discord_links_guild_id
    ON discord_links(guild_id) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_discord_links_discord_username
    ON discord_links(discord_username);

CREATE TABLE IF NOT EXISTS discord_link_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT discord_link_codes_hash_is_sha256 CHECK (code_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT discord_link_codes_expiry_after_creation CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_discord_link_codes_profile
    ON discord_link_codes(profile_id);
CREATE INDEX IF NOT EXISTS idx_discord_link_codes_expires
    ON discord_link_codes(expires_at) WHERE used_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_discord_link_codes_profile_unused
    ON discord_link_codes(profile_id, expires_at DESC) WHERE used_at IS NULL;

ALTER TABLE discord_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE discord_link_codes ENABLE ROW LEVEL SECURITY;

-- Пользователь может читать только свою привязку. Все изменения и таблица
-- кодов доступны исключительно service_role (RLS не даёт клиентских policy).
DROP POLICY IF EXISTS discord_links_select_own ON discord_links;
CREATE POLICY discord_links_select_own ON discord_links
    FOR SELECT TO authenticated
    USING (profile_id = auth.uid());

REVOKE ALL ON TABLE discord_links FROM anon, authenticated;
REVOKE ALL ON TABLE discord_link_codes FROM anon, authenticated;
GRANT SELECT ON TABLE discord_links TO authenticated;
GRANT ALL ON TABLE discord_links, discord_link_codes TO service_role;
