-- ============================================
-- Servers Table
-- ============================================

-- Servers table - stores game server information
-- Independent rows for Nevsky and Baltyisky
CREATE TABLE servers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,              -- 'Невский', 'Балтийский'
    code server_code_type NOT NULL UNIQUE, -- 'nevsky', 'baltyisky'
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,  -- Whether the server is active on the platform
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default servers
INSERT INTO servers (name, code) VALUES ('Невский', 'nevsky'), ('Балтийский', 'baltyisky')
ON CONFLICT (code) DO NOTHING;

-- Index for server lookups
CREATE INDEX idx_servers_code ON servers(code);
CREATE INDEX idx_servers_active ON servers(is_active);