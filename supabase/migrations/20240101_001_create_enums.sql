-- ============================================
-- Extensions and Types
-- ============================================

-- Create UUID extension if not exists
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- Enum Types for Database
-- ============================================

-- User roles in the system (matches frontend roles)
CREATE TYPE user_role_type AS ENUM (
    'owner',
    'main_admin',
    'category_head',
    'checker',
    'observer'
);

-- Application statuses
CREATE TYPE application_status_type AS ENUM (
    'draft',
    'submitted',
    'under_review',
    'needs_info',
    'interview_invited',
    'approved',
    'rejected',
    'withdrawn'
);

-- Game server codes
CREATE TYPE server_code_type AS ENUM (
    'nevsky',
    'baltyisky'
);

-- Application categories
CREATE TYPE category_name_type AS ENUM (
    'event_helper'
);

-- Interview statuses
CREATE TYPE interview_status_type AS ENUM (
    'pending',
    'completed',
    'cancelled'
);

-- Notification types
CREATE TYPE notification_type_type AS ENUM (
    'new_application',
    'status_change',
    'interview_scheduled',
    'interview_cancelled',
    'interview_reminder',
    'category_closed',
    'setting_toggled',
    'role_change'
);