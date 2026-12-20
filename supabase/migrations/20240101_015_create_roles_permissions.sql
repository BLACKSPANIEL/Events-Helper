-- ============================================
-- Roles and Permissions Tables
-- ============================================

-- Separate roles table for more granular permission management
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,           -- 'owner', 'main_admin', 'category_head', 'checker', 'observer'
    description TEXT,
    is_system_role BOOLEAN DEFAULT TRUE, -- Whether this is a built-in role
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert system roles
INSERT INTO roles (name, description) VALUES
    ('owner', 'Full system access - manages everything'),
    ('main_admin', 'General administrator - manages applications and staff'),
    ('category_head', 'Category leader - manages own category'),
    ('checker', 'Reviewer - reviews and changes application statuses'),
    ('observer', 'Read-only access - observes without editing')
ON CONFLICT (name) DO NOTHING;

-- Permissions table - granular access control
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,

    -- Resource/action combination
    resource TEXT NOT NULL,          -- The resource being accessed
    action TEXT NOT NULL,            -- The action being performed

    -- Category/server scope (NULL = all, otherwise limits scope)
    category_scope category_name_type,
    server_scope server_code_type,

    -- Timestamp
    created_at TIMESTAMPTZ DEFAULT NOW(),

    -- Unique constraint: One permission per (role, resource, action)
    UNIQUE(role_id, resource, action)
);

-- Insert default permissions for each role (JOIN roles by name, not by UUID literal)

-- Owner: ALL permissions
INSERT INTO permissions (role_id, resource, action, category_scope, server_scope)
SELECT r.id, res.resource, res.action, NULL, NULL
FROM roles r CROSS JOIN (
    SELECT 'applications' AS resource, unnest(ARRAY['create','read','update','delete','toggle']) AS action UNION ALL
    SELECT 'settings', unnest(ARRAY['create','read','update','delete','toggle']) UNION ALL
    SELECT 'users', unnest(ARRAY['create','read','update','delete']) UNION ALL
    SELECT 'categories', unnest(ARRAY['create','read','update','delete']) UNION ALL
    SELECT 'servers', unnest(ARRAY['create','read','update','delete']) UNION ALL
    SELECT 'audit', unnest(ARRAY['read']) UNION ALL
    SELECT 'interviews', unnest(ARRAY['create','read','update','delete'])
) res
WHERE r.name = 'owner'
ON CONFLICT (role_id, resource, action) DO NOTHING;

-- Main Admin: most permissions except sensitive ones
INSERT INTO permissions (role_id, resource, action, category_scope, server_scope)
SELECT r.id, res.resource, res.action, NULL, NULL
FROM roles r CROSS JOIN (
    SELECT 'applications' AS resource, unnest(ARRAY['create','read','update']) AS action UNION ALL
    SELECT 'settings', unnest(ARRAY['read','update','toggle']) UNION ALL
    SELECT 'users', unnest(ARRAY['read','update']) UNION ALL
    SELECT 'categories', unnest(ARRAY['read','update']) UNION ALL
    SELECT 'servers', unnest(ARRAY['read','update']) UNION ALL
    SELECT 'audit', unnest(ARRAY['read']) UNION ALL
    SELECT 'interviews', unnest(ARRAY['read','update'])
) res
WHERE r.name = 'main_admin'
ON CONFLICT (role_id, resource, action) DO NOTHING;

-- Category Head: limited to their category
INSERT INTO permissions (role_id, resource, action, category_scope, server_scope)
SELECT r.id, res.resource, res.action, res.category_scope, res.server_scope
FROM roles r CROSS JOIN (
    SELECT 'applications' AS resource, unnest(ARRAY['read','update']) AS action,
           NULL::category_name_type AS category_scope, NULL::server_code_type AS server_scope UNION ALL
    SELECT 'categories', unnest(ARRAY['read','update']), NULL, NULL UNION ALL
    SELECT 'servers', unnest(ARRAY['read']), NULL, NULL UNION ALL
    SELECT 'audit', unnest(ARRAY['read']), NULL, NULL UNION ALL
    SELECT 'interviews', unnest(ARRAY['read']), NULL, NULL
) res
WHERE r.name = 'category_head'
ON CONFLICT (role_id, resource, action) DO NOTHING;

-- Checker: limited permissions
INSERT INTO permissions (role_id, resource, action, category_scope, server_scope)
SELECT r.id, res.resource, res.action, res.category_scope, res.server_scope
FROM roles r CROSS JOIN (
    SELECT 'applications' AS resource, unnest(ARRAY['read','update']) AS action,
           NULL::category_name_type AS category_scope, NULL::server_code_type AS server_scope UNION ALL
    SELECT 'interviews', unnest(ARRAY['read']), NULL, NULL UNION ALL
    SELECT 'audit', unnest(ARRAY['read']), NULL, NULL
) res
WHERE r.name = 'checker'
ON CONFLICT (role_id, resource, action) DO NOTHING;

-- Observer: read-only minimal permissions
INSERT INTO permissions (role_id, resource, action, category_scope, server_scope)
SELECT r.id, res.resource, res.action, NULL, NULL
FROM roles r CROSS JOIN (
    SELECT 'applications' AS resource, unnest(ARRAY['read']) AS action UNION ALL
    SELECT 'categories', unnest(ARRAY['read']), NULL, NULL UNION ALL
    SELECT 'servers', unnest(ARRAY['read']), NULL, NULL
) res
WHERE r.name = 'observer'
ON CONFLICT (role_id, resource, action) DO NOTHING;

-- Indexes for permission queries
CREATE INDEX idx_permissions_role ON permissions(role_id);
CREATE INDEX idx_permissions_resource ON permissions(resource, action);
