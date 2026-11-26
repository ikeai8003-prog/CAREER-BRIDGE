-- Migration V11: Government Schemes & Application Redirection Tracking

CREATE TABLE IF NOT EXISTS government_scheme (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    short_name VARCHAR(128) NOT NULL,
    ministry VARCHAR(255) NOT NULL,
    category VARCHAR(64) NOT NULL,
    level VARCHAR(32) NOT NULL,
    benefit_amount VARCHAR(255) NOT NULL,
    benefit_type VARCHAR(128) NOT NULL,
    target_audience TEXT,
    break_duration_allowed VARCHAR(128),
    age_criteria VARCHAR(128),
    description TEXT,
    key_benefits_json TEXT,
    eligibility_criteria_json TEXT,
    required_documents_json TEXT,
    application_steps_json TEXT,
    official_url VARCHAR(512),
    application_url VARCHAR(512),
    helpline_phone VARCHAR(64),
    tags_json TEXT,
    official_source VARCHAR(255),
    last_verified_date VARCHAR(32),
    is_verified BOOLEAN DEFAULT TRUE,
    application_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_scheme_application (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    scheme_id VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'NOT_APPLIED',
    applied_date VARCHAR(32),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_scheme (user_id, scheme_id),
    INDEX idx_user_scheme_user (user_id),
    INDEX idx_user_scheme_scheme (scheme_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
