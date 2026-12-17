-- ============================================
-- Notifications Table
-- ============================================

-- Tracks sent notifications (Telegram, email, etc.)
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    
    -- Who/what this notification is about
    entity_type TEXT NOT NULL, -- 'application', 'interview', 'setting', 'profile', 'user'
    entity_id UUID,            -- The related entity's ID
    
    -- Notification details
    type notification_type_type NOT NULL, -- Type of notification
    title TEXT NOT NULL,       -- Short title
    message TEXT NOT NULL,     -- Full message body
    
    -- Delivery status
    delivery_method TEXT DEFAULT 'telegram', -- 'telegram', 'email', 'both', 'web'
    is_sent BOOLEAN DEFAULT FALSE,
    sent_at TIMESTAMPTZ,
    delivery_error TEXT,       -- If delivery failed
    
    -- Read status (for user-facing notifications)
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for notification queries
CREATE INDEX idx_notifications_user ON notifications(user_profile_id);
CREATE INDEX idx_notifications_entity ON notifications(entity_type, entity_id);
CREATE INDEX idx_notifications_type ON notifications(type);
CREATE INDEX idx_notifications_sent ON notifications(is_sent, sent_at);
CREATE INDEX idx_notifications_read ON notifications(is_read);