-- ============================================
-- Application Answers Table
-- ============================================

-- Stores individual answers from the multi-step application form
-- Each answer is linked to an application
CREATE TABLE application_answers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    
    -- Which step/section this answer belongs to
    step_number INTEGER NOT NULL, -- 1-5 corresponding to form steps
    
    -- The answer data
    field_name TEXT NOT NULL,          -- e.g., 'nickname', 'age', 'motivation'
    field_type TEXT NOT NULL,          -- e.g., 'text', 'textarea', 'radio', 'select'
    answer_text TEXT,                  -- The actual answer content
    answer_data JSONB DEFAULT '{}',    -- Structured data for complex fields
    
    -- Validation metadata
    is_valid BOOLEAN DEFAULT TRUE,
    validation_error TEXT,             -- Error message if validation failed
    
    -- Timestamp
    created_at TIMESTAMPTZ DEFAULT NOW(),

    -- One answer per application field, so saveDraftAnswers can upsert safely
    CONSTRAINT unique_answer_per_field UNIQUE (application_id, field_name)
);

-- Indexes for answer queries
CREATE INDEX idx_application_answers_app_id ON application_answers(application_id);
CREATE INDEX idx_application_answers_step ON application_answers(step_number, application_id);
CREATE INDEX idx_application_answers_field ON application_answers(field_name);