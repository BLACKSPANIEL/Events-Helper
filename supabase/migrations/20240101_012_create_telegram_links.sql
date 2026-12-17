-- ============================================
-- Telegram Links Table
-- ============================================

-- Stores user's Telegram connection information
CREATE TABLE telegram_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    
    -- Telegram data
    telegram_user_id BIGINT NOT NULL UNIQUE, -- Telegram numeric ID
    username TEXT,                         -- Telegram username
    first_name TEXT,
    last_name TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,        -- Whether notifications are enabled
    last_notification_at TIMESTAMPTZ,      -- When last notification was sent
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for telegram lookups
CREATE INDEX idx_telegram_links_user ON telegram_links(user_profile_id);
CREATE INDEX idx_telegram_links_telegram ON telegram_links(telegram_user_id);
CREATE INDEX idx_telegram_active ON telegram_links(is_active);