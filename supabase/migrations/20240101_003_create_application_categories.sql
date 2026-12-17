-- ============================================
-- Application Categories Table
-- ============================================

-- Application categories - the different types of applications
-- Independent of servers (a category can exist across multiple servers)
CREATE TABLE application_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name category_name_type NOT NULL UNIQUE, -- 'event_helper'
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    -- Optional: which servers this category applies to
    -- NULL means applies to all servers
    -- If specified, limits which server/category combinations have settings
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default category
INSERT INTO application_categories (name) VALUES ('event_helper')
ON CONFLICT (name) DO NOTHING;

-- Index for category lookups
CREATE INDEX idx_application_categories_name ON application_categories(name);
CREATE INDEX idx_application_categories_active ON application_categories(is_active);