-- Biometric Authentication Migration
-- Add biometric authentication support to HRMS system

-- ============================================
-- BIOMETRIC AUTHENTICATION TABLES
-- ============================================

-- Biometric devices table (fingerprint scanners, face recognition devices, etc.)
CREATE TABLE IF NOT EXISTS biometric_devices (
    id INT PRIMARY KEY AUTO_INCREMENT,
    device_name VARCHAR(100) NOT NULL,
    device_code VARCHAR(50) UNIQUE NOT NULL,
    device_type ENUM('fingerprint', 'face_recognition', 'iris_scan', 'palm_vein') NOT NULL,
    branch_id INT,
    department_id INT,
    location VARCHAR(255),
    ip_address VARCHAR(45),
    port INT,
    api_endpoint VARCHAR(255),
    device_model VARCHAR(100),
    manufacturer VARCHAR(100),
    serial_number VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    last_sync TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
    FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
    INDEX idx_device_code (device_code),
    INDEX idx_device_type (device_type),
    INDEX idx_branch_device (branch_id, device_type)
);

-- Biometric enrollments table (stores biometric templates for each user)
CREATE TABLE IF NOT EXISTS biometric_enrollments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    staff_id INT NOT NULL,
    biometric_type ENUM('fingerprint', 'face_recognition', 'iris_scan', 'palm_vein') NOT NULL,

    -- Fingerprint specific fields
    finger_position ENUM('left_thumb', 'left_index', 'left_middle', 'left_ring', 'left_little',
                         'right_thumb', 'right_index', 'right_middle', 'right_ring', 'right_little') NULL,
    fingerprint_template BLOB NULL, -- Encrypted fingerprint template
    fingerprint_quality INT NULL, -- Quality score (0-100)

    -- Face recognition specific fields
    face_template BLOB NULL, -- Encrypted face template
    face_image_path VARCHAR(255) NULL,
    face_quality INT NULL,

    -- Iris scan specific fields
    iris_template BLOB NULL,
    iris_eye ENUM('left', 'right', 'both') NULL,
    iris_quality INT NULL,

    -- Palm vein specific fields
    palm_vein_template BLOB NULL,
    palm_hand ENUM('left', 'right', 'both') NULL,
    palm_quality INT NULL,

    -- Common fields
    template_format VARCHAR(50), -- ISO format, proprietary format, etc.
    template_version VARCHAR(20),
    device_id INT,
    enrollment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_primary BOOLEAN DEFAULT FALSE, -- Primary biometric for this type
    is_active BOOLEAN DEFAULT TRUE,
    expiry_date DATE NULL, -- For templates that need periodic re-enrollment
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (device_id) REFERENCES biometric_devices(id) ON DELETE SET NULL,
    INDEX idx_user_biometric (user_id, biometric_type),
    INDEX idx_staff_biometric (staff_id, biometric_type),
    INDEX idx_biometric_active (biometric_type, is_active)
);

-- Biometric authentication logs table
CREATE TABLE IF NOT EXISTS biometric_auth_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    staff_id INT,
    biometric_enrollment_id INT,
    device_id INT,
    biometric_type ENUM('fingerprint', 'face_recognition', 'iris_scan', 'palm_vein') NOT NULL,
    auth_type ENUM('login', 'attendance_checkin', 'attendance_checkout', 'access_control', 'verification') NOT NULL,
    auth_status ENUM('success', 'failed', 'rejected', 'template_not_found', 'quality_low', 'device_error') NOT NULL,
    match_score DECIMAL(5, 2) NULL, -- Matching confidence score (0-100)
    quality_score INT NULL,
    failure_reason VARCHAR(255) NULL,
    ip_address VARCHAR(45),
    location_lat DECIMAL(10, 8) NULL,
    location_lng DECIMAL(11, 8) NULL,
    device_location VARCHAR(255),
    attempt_count INT DEFAULT 1,
    session_token VARCHAR(255) NULL,
    auth_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL,
    FOREIGN KEY (biometric_enrollment_id) REFERENCES biometric_enrollments(id) ON DELETE SET NULL,
    FOREIGN KEY (device_id) REFERENCES biometric_devices(id) ON DELETE SET NULL,
    INDEX idx_user_auth (user_id, auth_timestamp),
    INDEX idx_staff_auth (staff_id, auth_timestamp),
    INDEX idx_auth_status (auth_status, auth_timestamp),
    INDEX idx_auth_type (auth_type, auth_timestamp),
    INDEX idx_device_logs (device_id, auth_timestamp)
);

-- Biometric access control table (define who can access what with biometric)
CREATE TABLE IF NOT EXISTS biometric_access_control (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    staff_id INT NOT NULL,
    access_level ENUM('full', 'attendance_only', 'restricted', 'custom') DEFAULT 'attendance_only',

    -- Permissions
    can_login_with_biometric BOOLEAN DEFAULT TRUE,
    can_mark_attendance BOOLEAN DEFAULT TRUE,
    can_access_payroll BOOLEAN DEFAULT FALSE,
    can_approve_leaves BOOLEAN DEFAULT FALSE,
    can_view_reports BOOLEAN DEFAULT FALSE,

    -- Restrictions
    allowed_devices JSON NULL, -- Array of device IDs
    allowed_locations JSON NULL, -- Array of branch/department IDs
    allowed_time_start TIME NULL,
    allowed_time_end TIME NULL,
    allowed_days JSON NULL, -- Array of days: ['monday', 'tuesday', ...]

    -- Multi-factor settings
    require_password_with_biometric BOOLEAN DEFAULT FALSE,
    require_otp_with_biometric BOOLEAN DEFAULT FALSE,
    max_daily_attempts INT DEFAULT 10,
    lockout_duration_minutes INT DEFAULT 30,

    is_active BOOLEAN DEFAULT TRUE,
    effective_from DATE NOT NULL,
    effective_to DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_access (user_id),
    INDEX idx_access_level (access_level, is_active)
);

-- Biometric security settings table
CREATE TABLE IF NOT EXISTS biometric_security_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    setting_name VARCHAR(100) NOT NULL,
    setting_category ENUM('authentication', 'enrollment', 'matching', 'security', 'general') NOT NULL,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT NOT NULL,
    data_type ENUM('string', 'number', 'boolean', 'json') DEFAULT 'string',
    description TEXT,
    is_system BOOLEAN DEFAULT FALSE, -- System settings cannot be changed by users
    is_active BOOLEAN DEFAULT TRUE,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_category_key (setting_category, setting_key)
);

-- Biometric failed attempt tracking (for security)
CREATE TABLE IF NOT EXISTS biometric_failed_attempts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    staff_id INT,
    device_id INT,
    biometric_type ENUM('fingerprint', 'face_recognition', 'iris_scan', 'palm_vein') NOT NULL,
    failure_count INT DEFAULT 1,
    last_attempt_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    lockout_until TIMESTAMP NULL,
    is_locked BOOLEAN DEFAULT FALSE,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (device_id) REFERENCES biometric_devices(id) ON DELETE SET NULL,
    UNIQUE KEY unique_user_device (user_id, device_id),
    INDEX idx_locked_users (is_locked, lockout_until)
);

-- Add biometric fields to users table
ALTER TABLE users
    ADD COLUMN biometric_enabled BOOLEAN DEFAULT FALSE AFTER is_active,
    ADD COLUMN biometric_primary_type ENUM('fingerprint', 'face_recognition', 'iris_scan', 'palm_vein') NULL AFTER biometric_enabled,
    ADD COLUMN biometric_enrolled_at TIMESTAMP NULL AFTER biometric_primary_type,
    ADD COLUMN require_biometric BOOLEAN DEFAULT FALSE AFTER biometric_enrolled_at;

-- Add biometric fields to attendance table
ALTER TABLE attendance
    ADD COLUMN verified_by_biometric BOOLEAN DEFAULT FALSE AFTER status,
    ADD COLUMN biometric_device_id INT NULL AFTER verified_by_biometric,
    ADD COLUMN biometric_auth_log_id INT NULL AFTER biometric_device_id,
    ADD COLUMN biometric_match_score DECIMAL(5, 2) NULL AFTER biometric_auth_log_id,
    ADD FOREIGN KEY (biometric_device_id) REFERENCES biometric_devices(id) ON DELETE SET NULL,
    ADD FOREIGN KEY (biometric_auth_log_id) REFERENCES biometric_auth_logs(id) ON DELETE SET NULL;

-- ============================================
-- DEFAULT SECURITY SETTINGS
-- ============================================

INSERT INTO biometric_security_settings (setting_name, setting_category, setting_key, setting_value, data_type, description, is_system) VALUES
-- Authentication settings
('Minimum Match Score', 'authentication', 'min_match_score', '85', 'number', 'Minimum biometric match score required for authentication (0-100)', FALSE),
('Max Login Attempts', 'authentication', 'max_login_attempts', '3', 'number', 'Maximum failed biometric login attempts before lockout', FALSE),
('Lockout Duration', 'authentication', 'lockout_duration_minutes', '30', 'number', 'Account lockout duration in minutes after max attempts', FALSE),
('Session Timeout', 'authentication', 'session_timeout_minutes', '480', 'number', 'Biometric session timeout in minutes (8 hours default)', FALSE),

-- Enrollment settings
('Minimum Enrollment Quality', 'enrollment', 'min_enrollment_quality', '70', 'number', 'Minimum quality score required for biometric enrollment (0-100)', FALSE),
('Require Multiple Samples', 'enrollment', 'require_multiple_samples', 'true', 'boolean', 'Require multiple biometric samples during enrollment for better accuracy', FALSE),
('Template Expiry Days', 'enrollment', 'template_expiry_days', '365', 'number', 'Days until biometric template expires and requires re-enrollment', FALSE),

-- Matching settings
('False Accept Rate', 'matching', 'far_threshold', '0.01', 'number', 'False Accept Rate threshold (0.01 = 1:100)', TRUE),
('False Reject Rate', 'matching', 'frr_threshold', '0.05', 'number', 'False Reject Rate threshold (0.05 = 5:100)', TRUE),

-- Security settings
('Enable Liveness Detection', 'security', 'enable_liveness_detection', 'true', 'boolean', 'Enable liveness detection to prevent spoofing attacks', FALSE),
('Enable Encryption', 'security', 'enable_template_encryption', 'true', 'boolean', 'Encrypt biometric templates in database', TRUE),
('Audit All Attempts', 'security', 'audit_all_attempts', 'true', 'boolean', 'Log all biometric authentication attempts (success and failure)', TRUE),
('Enable Multi-Factor', 'security', 'enable_multi_factor', 'false', 'boolean', 'Require additional authentication factor with biometric', FALSE),

-- General settings
('Enable Auto Enrollment', 'general', 'enable_auto_enrollment', 'false', 'boolean', 'Allow automatic biometric enrollment during first login', FALSE),
('Attendance Mode', 'general', 'attendance_biometric_mode', 'optional', 'string', 'Biometric for attendance: required, optional, disabled', FALSE);

-- ============================================
-- VIEWS FOR REPORTING
-- ============================================

-- Biometric enrollment status view
CREATE OR REPLACE VIEW v_biometric_enrollment_status AS
SELECT
    s.id as staff_id,
    s.employee_code,
    CONCAT(s.first_name, ' ', s.last_name) AS staff_name,
    s.designation,
    d.department_name,
    b.branch_name,
    u.biometric_enabled,
    u.biometric_primary_type,
    u.biometric_enrolled_at,
    COUNT(be.id) as total_enrollments,
    SUM(CASE WHEN be.biometric_type = 'fingerprint' THEN 1 ELSE 0 END) as fingerprint_count,
    SUM(CASE WHEN be.biometric_type = 'face_recognition' THEN 1 ELSE 0 END) as face_count,
    SUM(CASE WHEN be.biometric_type = 'iris_scan' THEN 1 ELSE 0 END) as iris_count,
    SUM(CASE WHEN be.biometric_type = 'palm_vein' THEN 1 ELSE 0 END) as palm_count,
    s.is_active
FROM staff s
LEFT JOIN users u ON s.user_id = u.id
LEFT JOIN biometric_enrollments be ON s.id = be.staff_id AND be.is_active = TRUE
LEFT JOIN departments d ON s.department_id = d.id
LEFT JOIN branches b ON s.branch_id = b.id
GROUP BY s.id, s.employee_code, s.first_name, s.last_name, s.designation,
         d.department_name, b.branch_name, u.biometric_enabled,
         u.biometric_primary_type, u.biometric_enrolled_at, s.is_active;

-- Biometric authentication statistics view
CREATE OR REPLACE VIEW v_biometric_auth_stats AS
SELECT
    DATE(auth_timestamp) as auth_date,
    biometric_type,
    auth_type,
    COUNT(*) as total_attempts,
    SUM(CASE WHEN auth_status = 'success' THEN 1 ELSE 0 END) as successful_attempts,
    SUM(CASE WHEN auth_status = 'failed' THEN 1 ELSE 0 END) as failed_attempts,
    SUM(CASE WHEN auth_status = 'rejected' THEN 1 ELSE 0 END) as rejected_attempts,
    AVG(CASE WHEN auth_status = 'success' THEN match_score ELSE NULL END) as avg_match_score,
    MIN(CASE WHEN auth_status = 'success' THEN match_score ELSE NULL END) as min_match_score,
    MAX(CASE WHEN auth_status = 'success' THEN match_score ELSE NULL END) as max_match_score
FROM biometric_auth_logs
GROUP BY DATE(auth_timestamp), biometric_type, auth_type;

-- Device usage statistics view
CREATE OR REPLACE VIEW v_biometric_device_stats AS
SELECT
    bd.id as device_id,
    bd.device_name,
    bd.device_code,
    bd.device_type,
    b.branch_name,
    d.department_name,
    bd.location,
    COUNT(bal.id) as total_authentications,
    SUM(CASE WHEN bal.auth_status = 'success' THEN 1 ELSE 0 END) as successful_auth,
    SUM(CASE WHEN bal.auth_status != 'success' THEN 1 ELSE 0 END) as failed_auth,
    MAX(bal.auth_timestamp) as last_used,
    bd.is_active
FROM biometric_devices bd
LEFT JOIN biometric_auth_logs bal ON bd.id = bal.device_id
LEFT JOIN branches b ON bd.branch_id = b.id
LEFT JOIN departments d ON bd.department_id = d.id
GROUP BY bd.id, bd.device_name, bd.device_code, bd.device_type,
         b.branch_name, d.department_name, bd.location, bd.is_active;

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

-- Add indexes for faster biometric matching queries
CREATE INDEX idx_enrollment_user_type ON biometric_enrollments(user_id, biometric_type, is_active);
CREATE INDEX idx_enrollment_staff_type ON biometric_enrollments(staff_id, biometric_type, is_active);
CREATE INDEX idx_auth_logs_timestamp ON biometric_auth_logs(auth_timestamp DESC);
CREATE INDEX idx_auth_logs_user_status ON biometric_auth_logs(user_id, auth_status, auth_timestamp);

-- ============================================
-- STORED PROCEDURES
-- ============================================

DELIMITER $$

-- Procedure to check if user is locked out
CREATE PROCEDURE sp_check_biometric_lockout(
    IN p_user_id INT,
    OUT p_is_locked BOOLEAN,
    OUT p_lockout_until TIMESTAMP
)
BEGIN
    SELECT is_locked, lockout_until
    INTO p_is_locked, p_lockout_until
    FROM biometric_failed_attempts
    WHERE user_id = p_user_id
    AND is_locked = TRUE
    AND (lockout_until IS NULL OR lockout_until > NOW())
    LIMIT 1;

    IF p_is_locked IS NULL THEN
        SET p_is_locked = FALSE;
    END IF;
END$$

-- Procedure to record biometric authentication attempt
CREATE PROCEDURE sp_record_biometric_attempt(
    IN p_user_id INT,
    IN p_staff_id INT,
    IN p_device_id INT,
    IN p_biometric_type VARCHAR(50),
    IN p_auth_type VARCHAR(50),
    IN p_auth_status VARCHAR(50),
    IN p_match_score DECIMAL(5,2),
    IN p_ip_address VARCHAR(45)
)
BEGIN
    DECLARE v_enrollment_id INT;

    -- Get enrollment ID if authentication was successful
    IF p_auth_status = 'success' THEN
        SELECT id INTO v_enrollment_id
        FROM biometric_enrollments
        WHERE user_id = p_user_id
        AND biometric_type = p_biometric_type
        AND is_active = TRUE
        AND is_primary = TRUE
        LIMIT 1;
    END IF;

    -- Insert authentication log
    INSERT INTO biometric_auth_logs (
        user_id, staff_id, biometric_enrollment_id, device_id,
        biometric_type, auth_type, auth_status, match_score, ip_address
    ) VALUES (
        p_user_id, p_staff_id, v_enrollment_id, p_device_id,
        p_biometric_type, p_auth_type, p_auth_status, p_match_score, p_ip_address
    );

    -- Update failed attempts tracking
    IF p_auth_status != 'success' THEN
        INSERT INTO biometric_failed_attempts (
            user_id, staff_id, device_id, biometric_type, failure_count, ip_address
        ) VALUES (
            p_user_id, p_staff_id, p_device_id, p_biometric_type, 1, p_ip_address
        )
        ON DUPLICATE KEY UPDATE
            failure_count = failure_count + 1,
            last_attempt_time = CURRENT_TIMESTAMP,
            is_locked = IF(failure_count + 1 >= 3, TRUE, FALSE),
            lockout_until = IF(failure_count + 1 >= 3, DATE_ADD(NOW(), INTERVAL 30 MINUTE), NULL);
    ELSE
        -- Reset failed attempts on success
        DELETE FROM biometric_failed_attempts
        WHERE user_id = p_user_id AND device_id = p_device_id;
    END IF;
END$$

DELIMITER ;
