-- HRMS Database Schema
-- Created: 2026-01-22
-- Description: Complete HRMS system with payroll, incentives, and staff management

-- ============================================
-- CORE TABLES
-- ============================================

-- Users table (Admin, Manager, Staff)
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'manager', 'staff') NOT NULL DEFAULT 'staff',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_role (role),
    INDEX idx_email (email)
);

-- Branches table
CREATE TABLE IF NOT EXISTS branches (
    id INT PRIMARY KEY AUTO_INCREMENT,
    branch_name VARCHAR(100) NOT NULL,
    branch_code VARCHAR(20) UNIQUE NOT NULL,
    location VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(10),
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_branch_code (branch_code)
);

-- Departments table
CREATE TABLE IF NOT EXISTS departments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    department_name VARCHAR(100) NOT NULL,
    department_code VARCHAR(20) UNIQUE NOT NULL,
    branch_id INT,
    is_workshop BOOLEAN DEFAULT FALSE,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
    INDEX idx_branch_dept (branch_id, department_code)
);

-- Staff table
CREATE TABLE IF NOT EXISTS staff (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT UNIQUE,
    employee_code VARCHAR(50) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    date_of_birth DATE,
    gender ENUM('male', 'female', 'other'),
    phone VARCHAR(20),
    alternate_phone VARCHAR(20),
    email VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(10),
    department_id INT,
    branch_id INT,
    designation VARCHAR(100),
    joining_date DATE NOT NULL,
    confirmation_date DATE,
    employment_type ENUM('permanent', 'contract', 'temporary') DEFAULT 'permanent',
    is_active BOOLEAN DEFAULT TRUE,
    profile_photo VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
    INDEX idx_employee_code (employee_code),
    INDEX idx_department (department_id),
    INDEX idx_branch (branch_id)
);

-- ============================================
-- PAYROLL TABLES
-- ============================================

-- Salary packages table
CREATE TABLE IF NOT EXISTS salary_packages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT NOT NULL,
    basic_salary DECIMAL(10, 2) NOT NULL,
    hra DECIMAL(10, 2) DEFAULT 0,
    conveyance DECIMAL(10, 2) DEFAULT 0,
    medical_allowance DECIMAL(10, 2) DEFAULT 0,
    special_allowance DECIMAL(10, 2) DEFAULT 0,
    other_allowance DECIMAL(10, 2) DEFAULT 0,
    pf_employee DECIMAL(10, 2) DEFAULT 0,
    pf_employer DECIMAL(10, 2) DEFAULT 0,
    esi DECIMAL(10, 2) DEFAULT 0,
    professional_tax DECIMAL(10, 2) DEFAULT 0,
    tds DECIMAL(10, 2) DEFAULT 0,
    other_deductions DECIMAL(10, 2) DEFAULT 0,
    gross_salary DECIMAL(10, 2) GENERATED ALWAYS AS (
        basic_salary + hra + conveyance + medical_allowance + special_allowance + other_allowance
    ) STORED,
    net_salary DECIMAL(10, 2) GENERATED ALWAYS AS (
        basic_salary + hra + conveyance + medical_allowance + special_allowance + other_allowance
        - pf_employee - esi - professional_tax - tds - other_deductions
    ) STORED,
    effective_from DATE NOT NULL,
    effective_to DATE,
    is_current BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    INDEX idx_staff_salary (staff_id, is_current),
    INDEX idx_effective_dates (effective_from, effective_to)
);

-- Attendance table
CREATE TABLE IF NOT EXISTS attendance (
    id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT NOT NULL,
    attendance_date DATE NOT NULL,
    check_in TIME,
    check_out TIME,
    status ENUM('present', 'absent', 'half_day', 'on_leave', 'holiday', 'week_off') DEFAULT 'present',
    working_hours DECIMAL(4, 2) DEFAULT 0,
    overtime_hours DECIMAL(4, 2) DEFAULT 0,
    late_minutes INT DEFAULT 0,
    early_leaving_minutes INT DEFAULT 0,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    UNIQUE KEY unique_staff_date (staff_id, attendance_date),
    INDEX idx_attendance_date (attendance_date),
    INDEX idx_staff_attendance (staff_id, attendance_date)
);

-- Payroll table
CREATE TABLE IF NOT EXISTS payroll (
    id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT NOT NULL,
    salary_package_id INT NOT NULL,
    month INT NOT NULL,
    year INT NOT NULL,
    total_working_days INT NOT NULL,
    present_days INT NOT NULL,
    absent_days INT DEFAULT 0,
    half_days INT DEFAULT 0,
    leave_days INT DEFAULT 0,
    overtime_hours DECIMAL(5, 2) DEFAULT 0,
    late_deduction DECIMAL(10, 2) DEFAULT 0,
    overtime_amount DECIMAL(10, 2) DEFAULT 0,
    basic_salary DECIMAL(10, 2) NOT NULL,
    allowances DECIMAL(10, 2) DEFAULT 0,
    gross_salary DECIMAL(10, 2) NOT NULL,
    deductions DECIMAL(10, 2) DEFAULT 0,
    incentives DECIMAL(10, 2) DEFAULT 0,
    net_salary DECIMAL(10, 2) NOT NULL,
    payment_date DATE,
    payment_mode ENUM('bank_transfer', 'cash', 'cheque') DEFAULT 'bank_transfer',
    payment_status ENUM('pending', 'processed', 'paid', 'on_hold') DEFAULT 'pending',
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (salary_package_id) REFERENCES salary_packages(id),
    UNIQUE KEY unique_staff_month_year (staff_id, month, year),
    INDEX idx_payroll_period (month, year),
    INDEX idx_payment_status (payment_status)
);

-- ============================================
-- LEAVE MANAGEMENT TABLES
-- ============================================

-- Leave types table
CREATE TABLE IF NOT EXISTS leave_types (
    id INT PRIMARY KEY AUTO_INCREMENT,
    leave_type_name VARCHAR(100) NOT NULL,
    leave_code VARCHAR(20) UNIQUE NOT NULL,
    annual_quota INT DEFAULT 0,
    is_paid BOOLEAN DEFAULT TRUE,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Leave balance table
CREATE TABLE IF NOT EXISTS leave_balance (
    id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT NOT NULL,
    leave_type_id INT NOT NULL,
    year INT NOT NULL,
    opening_balance INT DEFAULT 0,
    earned INT DEFAULT 0,
    taken INT DEFAULT 0,
    balance INT GENERATED ALWAYS AS (opening_balance + earned - taken) STORED,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (leave_type_id) REFERENCES leave_types(id) ON DELETE CASCADE,
    UNIQUE KEY unique_staff_leave_year (staff_id, leave_type_id, year)
);

-- Leave applications table
CREATE TABLE IF NOT EXISTS leave_applications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT NOT NULL,
    leave_type_id INT NOT NULL,
    from_date DATE NOT NULL,
    to_date DATE NOT NULL,
    total_days INT NOT NULL,
    reason TEXT NOT NULL,
    application_date DATE DEFAULT (CURRENT_DATE),
    status ENUM('pending', 'approved', 'rejected', 'cancelled') DEFAULT 'pending',
    approved_by INT,
    approved_date DATE,
    rejection_reason TEXT,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (leave_type_id) REFERENCES leave_types(id),
    FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_staff_leave (staff_id, status),
    INDEX idx_leave_dates (from_date, to_date),
    INDEX idx_status (status)
);

-- Duty schedule table
CREATE TABLE IF NOT EXISTS duty_schedule (
    id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT NOT NULL,
    schedule_date DATE NOT NULL,
    shift_start TIME NOT NULL,
    shift_end TIME NOT NULL,
    break_duration INT DEFAULT 0, -- in minutes
    is_week_off BOOLEAN DEFAULT FALSE,
    is_holiday BOOLEAN DEFAULT FALSE,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    UNIQUE KEY unique_staff_schedule (staff_id, schedule_date),
    INDEX idx_schedule_date (schedule_date)
);

-- ============================================
-- INCENTIVE TABLES
-- ============================================

-- Product categories table (Gold, Diamond, Silver, etc.)
CREATE TABLE IF NOT EXISTS product_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    category_name VARCHAR(50) NOT NULL,
    category_code VARCHAR(20) UNIQUE NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Incentive schemes table
CREATE TABLE IF NOT EXISTS incentive_schemes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    scheme_name VARCHAR(100) NOT NULL,
    scheme_code VARCHAR(50) UNIQUE NOT NULL,
    product_category_id INT,
    scheme_type ENUM('studex', 'pims', '18k', 'premium', 'gold', 'diamond', '3g_item', 'urgent', 'precious', 'silver') NOT NULL,
    calculation_basis ENUM('per_piece', 'per_gram', 'percentage', 'target_based') NOT NULL,

    -- For per piece/gram calculations
    individual_rate DECIMAL(10, 2) DEFAULT 0,
    manager_rate DECIMAL(10, 2) DEFAULT 0,
    common_rate DECIMAL(10, 2) DEFAULT 0,

    -- For percentage based calculations
    individual_percentage DECIMAL(5, 2) DEFAULT 0,
    manager_percentage DECIMAL(5, 2) DEFAULT 0,
    common_percentage DECIMAL(5, 2) DEFAULT 0,

    -- For target based calculations
    target_amount DECIMAL(10, 2) DEFAULT 0,
    target_quantity DECIMAL(10, 2) DEFAULT 0,

    -- Department wise distribution
    sales_department_share DECIMAL(5, 2) DEFAULT 100, -- percentage
    other_department_share DECIMAL(5, 2) DEFAULT 0, -- percentage

    -- Scheme tier (25, 50, 75, 100)
    scheme_tier INT DEFAULT 0,

    is_active BOOLEAN DEFAULT TRUE,
    effective_from DATE NOT NULL,
    effective_to DATE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (product_category_id) REFERENCES product_categories(id) ON DELETE SET NULL,
    INDEX idx_scheme_type (scheme_type),
    INDEX idx_effective_dates (effective_from, effective_to)
);

-- Sales transactions table
CREATE TABLE IF NOT EXISTS sales_transactions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    transaction_code VARCHAR(50) UNIQUE NOT NULL,
    transaction_date DATE NOT NULL,
    staff_id INT NOT NULL,
    department_id INT,
    product_category_id INT NOT NULL,
    product_name VARCHAR(255),
    quantity DECIMAL(10, 3) DEFAULT 1, -- for pieces
    weight_grams DECIMAL(10, 3) DEFAULT 0, -- for gold/silver
    sale_value DECIMAL(12, 2) NOT NULL,
    cost_value DECIMAL(12, 2) DEFAULT 0,
    customer_name VARCHAR(255),
    customer_phone VARCHAR(20),
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
    FOREIGN KEY (product_category_id) REFERENCES product_categories(id),
    INDEX idx_transaction_date (transaction_date),
    INDEX idx_staff_sales (staff_id, transaction_date),
    INDEX idx_category (product_category_id)
);

-- Incentive calculations table
CREATE TABLE IF NOT EXISTS incentive_calculations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT NOT NULL,
    calculation_period_month INT NOT NULL,
    calculation_period_year INT NOT NULL,
    incentive_scheme_id INT NOT NULL,

    -- Calculation details
    total_sales_value DECIMAL(12, 2) DEFAULT 0,
    total_quantity DECIMAL(10, 3) DEFAULT 0,
    total_weight_grams DECIMAL(10, 3) DEFAULT 0,

    -- Incentive breakdown
    individual_incentive DECIMAL(10, 2) DEFAULT 0,
    common_incentive DECIMAL(10, 2) DEFAULT 0,
    manager_incentive DECIMAL(10, 2) DEFAULT 0,
    total_incentive DECIMAL(10, 2) GENERATED ALWAYS AS (
        individual_incentive + common_incentive + manager_incentive
    ) STORED,

    -- Attendance multiplier (for schemes that depend on attendance)
    attendance_percentage DECIMAL(5, 2) DEFAULT 100,
    adjusted_incentive DECIMAL(10, 2) DEFAULT 0,

    status ENUM('calculated', 'approved', 'paid', 'on_hold') DEFAULT 'calculated',
    approved_by INT,
    approved_date DATE,
    payment_date DATE,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (incentive_scheme_id) REFERENCES incentive_schemes(id),
    FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE KEY unique_staff_period_scheme (staff_id, calculation_period_month, calculation_period_year, incentive_scheme_id),
    INDEX idx_calculation_period (calculation_period_month, calculation_period_year),
    INDEX idx_status (status)
);

-- Daily targets table (for Gold and target-based incentives)
CREATE TABLE IF NOT EXISTS daily_targets (
    id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT NOT NULL,
    department_id INT,
    target_date DATE NOT NULL,
    product_category_id INT NOT NULL,
    target_quantity DECIMAL(10, 3) DEFAULT 0,
    target_weight_grams DECIMAL(10, 3) DEFAULT 0,
    target_value DECIMAL(12, 2) DEFAULT 0,
    achieved_quantity DECIMAL(10, 3) DEFAULT 0,
    achieved_weight_grams DECIMAL(10, 3) DEFAULT 0,
    achieved_value DECIMAL(12, 2) DEFAULT 0,
    achievement_percentage DECIMAL(5, 2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
    FOREIGN KEY (product_category_id) REFERENCES product_categories(id),
    UNIQUE KEY unique_staff_target_date (staff_id, target_date, product_category_id),
    INDEX idx_target_date (target_date)
);

-- ============================================
-- DOCUMENT MANAGEMENT TABLES
-- ============================================

-- Offer letters table
CREATE TABLE IF NOT EXISTS offer_letters (
    id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT NOT NULL,
    offer_letter_number VARCHAR(50) UNIQUE NOT NULL,
    offer_date DATE NOT NULL,
    joining_date DATE NOT NULL,
    designation VARCHAR(100) NOT NULL,
    department_id INT,
    branch_id INT,
    salary_offered DECIMAL(10, 2) NOT NULL,
    offer_letter_path VARCHAR(255),
    status ENUM('draft', 'sent', 'accepted', 'rejected', 'expired') DEFAULT 'draft',
    accepted_date DATE,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
    INDEX idx_offer_status (status)
);

-- ============================================
-- SOCIAL MEDIA / MONITORING TABLES
-- ============================================

-- Social media posts table (for INS - Instagram marketing)
CREATE TABLE IF NOT EXISTS social_media_posts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    posted_by INT NOT NULL,
    post_type ENUM('story', 'feed', 'reel', 'status') NOT NULL,
    platform ENUM('instagram', 'facebook', 'whatsapp', 'twitter') NOT NULL,
    post_title VARCHAR(255),
    post_description TEXT,
    media_url VARCHAR(255),
    scheduled_time TIMESTAMP,
    posted_time TIMESTAMP,
    status ENUM('draft', 'scheduled', 'posted', 'failed') DEFAULT 'draft',
    engagement_likes INT DEFAULT 0,
    engagement_comments INT DEFAULT 0,
    engagement_shares INT DEFAULT 0,
    engagement_views INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (posted_by) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_post_status (status),
    INDEX idx_platform (platform)
);

-- Management monitoring/reports table
CREATE TABLE IF NOT EXISTS monitoring_reports (
    id INT PRIMARY KEY AUTO_INCREMENT,
    report_type ENUM('daily', 'weekly', 'monthly', 'quarterly', 'annual') NOT NULL,
    report_date DATE NOT NULL,
    branch_id INT,
    department_id INT,
    total_sales DECIMAL(12, 2) DEFAULT 0,
    total_incentives DECIMAL(10, 2) DEFAULT 0,
    total_payroll DECIMAL(12, 2) DEFAULT 0,
    staff_count INT DEFAULT 0,
    attendance_percentage DECIMAL(5, 2) DEFAULT 0,
    target_achievement_percentage DECIMAL(5, 2) DEFAULT 0,
    report_data JSON,
    generated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
    FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
    FOREIGN KEY (generated_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_report_date (report_date),
    INDEX idx_report_type (report_type)
);

-- ============================================
-- AUDIT TRAIL TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS audit_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(100),
    record_id INT,
    old_values JSON,
    new_values JSON,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_user_action (user_id, action),
    INDEX idx_table_record (table_name, record_id),
    INDEX idx_created_at (created_at)
);

-- ============================================
-- INITIAL DATA INSERTS
-- ============================================

-- Insert default leave types
INSERT INTO leave_types (leave_type_name, leave_code, annual_quota, is_paid) VALUES
('Casual Leave', 'CL', 12, TRUE),
('Sick Leave', 'SL', 12, TRUE),
('Earned Leave', 'EL', 15, TRUE),
('Maternity Leave', 'ML', 90, TRUE),
('Paternity Leave', 'PL', 7, TRUE),
('Leave Without Pay', 'LWP', 0, FALSE);

-- Insert product categories
INSERT INTO product_categories (category_name, category_code, description) VALUES
('Gold', 'GOLD', 'Gold ornaments and jewelry'),
('Diamond', 'DIAMOND', 'Diamond jewelry'),
('Silver', 'SILVER', 'Silver ornaments and jewelry'),
('Platinum', 'PLATINUM', 'Platinum jewelry'),
('Precious Stones', 'PRECIOUS', 'Precious stone jewelry'),
('3g Items', '3G', '3 gram gold items');

-- Insert default incentive schemes based on handwritten notes
INSERT INTO incentive_schemes (
    scheme_name, scheme_code, scheme_type, calculation_basis,
    individual_rate, manager_rate, effective_from
) VALUES
('Studex Per Piece', 'STUDEX_PP', 'studex', 'per_piece', 25.00, 0, '2026-01-01');

INSERT INTO incentive_schemes (
    scheme_name, scheme_code, product_category_id, scheme_type, calculation_basis,
    individual_percentage, manager_percentage, effective_from
) VALUES
('PIMS Percentage', 'PIMS_PCT', 1, 'pims', 'percentage', 0.40, 0.30, '2026-01-01'),
('18K Percentage', '18K_PCT', 1, '18k', 'percentage', 0.60, 0, '2026-01-01'),
('18K Common', '18K_CMN', 1, '18k', 'percentage', 0, 0, '2026-01-01'),
('Premium Percentage', 'PREMIUM_PCT', 1, 'premium', 'percentage', 0.50, 0.30, '2026-01-01');

-- Gold target based (per gram/2)
INSERT INTO incentive_schemes (
    scheme_name, scheme_code, product_category_id, scheme_type, calculation_basis,
    individual_rate, sales_department_share, other_department_share, effective_from
) VALUES
('Gold Daily Target', 'GOLD_TARGET', 1, 'gold', 'target_based', 0.50, 100, 50, '2026-01-01');

-- Diamond incentives
INSERT INTO incentive_schemes (
    scheme_name, scheme_code, product_category_id, scheme_type, calculation_basis,
    individual_percentage, common_percentage, effective_from
) VALUES
('Diamond Individual', 'DIAMOND_IND', 2, 'diamond', 'percentage', 1.00, 0.15, '2026-01-01');

-- 3g Item incentives
INSERT INTO incentive_schemes (
    scheme_name, scheme_code, product_category_id, scheme_type, calculation_basis,
    individual_rate, common_rate, effective_from
) VALUES
('3g Item Incentive', '3G_INC', 6, '3g_item', 'per_gram', 0.33, 3.00, '2026-01-01');

-- Urgent, Precious, Silver incentives
INSERT INTO incentive_schemes (
    scheme_name, scheme_code, product_category_id, scheme_type, calculation_basis,
    individual_percentage, manager_percentage, effective_from
) VALUES
('Urgent Percentage', 'URGENT_PCT', NULL, 'urgent', 'percentage', 1.00, 0.25, '2026-01-01'),
('Precious Percentage', 'PRECIOUS_PCT', 5, 'precious', 'percentage', 0.50, 0.30, '2026-01-01'),
('Silver Percentage', 'SILVER_PCT', 3, 'silver', 'percentage', 6.00, 2.00, '2026-01-01');

-- ============================================
-- VIEWS FOR REPORTING
-- ============================================

-- Staff summary view
CREATE OR REPLACE VIEW v_staff_summary AS
SELECT
    s.id,
    s.employee_code,
    CONCAT(s.first_name, ' ', s.last_name) AS full_name,
    s.designation,
    d.department_name,
    b.branch_name,
    b.location,
    s.joining_date,
    u.role,
    sp.gross_salary,
    sp.net_salary,
    s.is_active
FROM staff s
LEFT JOIN users u ON s.user_id = u.id
LEFT JOIN departments d ON s.department_id = d.id
LEFT JOIN branches b ON s.branch_id = b.id
LEFT JOIN salary_packages sp ON s.id = sp.staff_id AND sp.is_current = TRUE;

-- Monthly payroll summary view
CREATE OR REPLACE VIEW v_payroll_summary AS
SELECT
    p.id,
    p.month,
    p.year,
    s.employee_code,
    CONCAT(s.first_name, ' ', s.last_name) AS staff_name,
    d.department_name,
    b.branch_name,
    p.present_days,
    p.total_working_days,
    p.overtime_hours,
    p.basic_salary,
    p.allowances,
    p.gross_salary,
    p.deductions,
    p.incentives,
    p.net_salary,
    p.payment_status
FROM payroll p
JOIN staff s ON p.staff_id = s.id
LEFT JOIN departments d ON s.department_id = d.id
LEFT JOIN branches b ON s.branch_id = b.id;

-- Incentive summary view
CREATE OR REPLACE VIEW v_incentive_summary AS
SELECT
    ic.id,
    ic.calculation_period_month AS month,
    ic.calculation_period_year AS year,
    s.employee_code,
    CONCAT(s.first_name, ' ', s.last_name) AS staff_name,
    d.department_name,
    isc.scheme_name,
    isc.scheme_type,
    ic.total_sales_value,
    ic.total_quantity,
    ic.total_weight_grams,
    ic.individual_incentive,
    ic.common_incentive,
    ic.manager_incentive,
    ic.total_incentive,
    ic.adjusted_incentive,
    ic.status
FROM incentive_calculations ic
JOIN staff s ON ic.staff_id = s.id
JOIN incentive_schemes isc ON ic.incentive_scheme_id = isc.id
LEFT JOIN departments d ON s.department_id = d.id;

-- Leave balance view
CREATE OR REPLACE VIEW v_leave_balance AS
SELECT
    lb.id,
    s.employee_code,
    CONCAT(s.first_name, ' ', s.last_name) AS staff_name,
    lt.leave_type_name,
    lb.year,
    lb.opening_balance,
    lb.earned,
    lb.taken,
    lb.balance
FROM leave_balance lb
JOIN staff s ON lb.staff_id = s.id
JOIN leave_types lt ON lb.leave_type_id = lt.id;
