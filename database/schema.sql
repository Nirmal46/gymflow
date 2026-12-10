CREATE DATABASE IF NOT EXISTS gymflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gymflow;

CREATE TABLE IF NOT EXISTS users (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 full_name VARCHAR(120) NOT NULL,
 email VARCHAR(190) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 role ENUM('admin','trainer','member') NOT NULL DEFAULT 'member',
 phone VARCHAR(30), status ENUM('active','inactive') NOT NULL DEFAULT 'active',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS members (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL UNIQUE,
 date_of_birth DATE NULL, gender VARCHAR(30), address VARCHAR(255), emergency_contact VARCHAR(120), training_time VARCHAR(40) NULL,
 joined_on DATE NOT NULL,
 CONSTRAINT fk_members_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS trainers (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL UNIQUE,
 specialization VARCHAR(120), certification VARCHAR(180), hire_date DATE,
 CONSTRAINT fk_trainers_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS membership_plans (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(100) NOT NULL, duration_days INT UNSIGNED NOT NULL,
 price DECIMAL(10,2) NOT NULL, description TEXT, status ENUM('active','inactive') NOT NULL DEFAULT 'active',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS memberships (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 member_id BIGINT UNSIGNED NOT NULL, plan_id BIGINT UNSIGNED NOT NULL,
 start_date DATE NOT NULL, end_date DATE NOT NULL,
 status ENUM('active','expired','cancelled','pending','inactive') NOT NULL DEFAULT 'pending',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(member_id) REFERENCES members(id), FOREIGN KEY(plan_id) REFERENCES membership_plans(id),
 INDEX idx_membership_member_status(member_id,status), INDEX idx_membership_end(end_date)
);
CREATE TABLE IF NOT EXISTS payments (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 member_id BIGINT UNSIGNED NOT NULL, membership_id BIGINT UNSIGNED NULL,
 amount DECIMAL(10,2) NOT NULL, method ENUM('cash','card','bank_transfer','online') NOT NULL,
 reference_no VARCHAR(100), paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 status ENUM('paid','pending','refunded') NOT NULL DEFAULT 'paid',
 FOREIGN KEY(member_id) REFERENCES members(id), FOREIGN KEY(membership_id) REFERENCES memberships(id)
);
CREATE TABLE IF NOT EXISTS attendance (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 member_id BIGINT UNSIGNED NOT NULL, check_in DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 check_out DATETIME NULL, recorded_by BIGINT UNSIGNED NULL,
 FOREIGN KEY(member_id) REFERENCES members(id), FOREIGN KEY(recorded_by) REFERENCES users(id),
 INDEX idx_attendance_checkin(check_in)
);
CREATE TABLE IF NOT EXISTS trainer_assignments (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 trainer_id BIGINT UNSIGNED NOT NULL, member_id BIGINT UNSIGNED NOT NULL,
 assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uq_trainer_member(trainer_id,member_id),
 FOREIGN KEY(trainer_id) REFERENCES trainers(id), FOREIGN KEY(member_id) REFERENCES members(id)
);
CREATE TABLE IF NOT EXISTS workout_plans (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 trainer_id BIGINT UNSIGNED NOT NULL, title VARCHAR(140) NOT NULL, description TEXT,
 difficulty ENUM('beginner','intermediate','advanced') NOT NULL DEFAULT 'beginner',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(trainer_id) REFERENCES trainers(id)
);
CREATE TABLE IF NOT EXISTS workout_assignments (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 workout_plan_id BIGINT UNSIGNED NOT NULL, member_id BIGINT UNSIGNED NOT NULL,
 assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, target_date DATE NULL,
 FOREIGN KEY(workout_plan_id) REFERENCES workout_plans(id), FOREIGN KEY(member_id) REFERENCES members(id)
);
CREATE TABLE IF NOT EXISTS fitness_progress (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 member_id BIGINT UNSIGNED NOT NULL, recorded_on DATE NOT NULL,
 weight_kg DECIMAL(6,2), body_fat_percent DECIMAL(5,2), notes TEXT,
 recorded_by BIGINT UNSIGNED NULL,
 FOREIGN KEY(member_id) REFERENCES members(id), FOREIGN KEY(recorded_by) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS equipment (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(140) NOT NULL, category VARCHAR(100), purchase_date DATE NULL,
 condition_status ENUM('good','needs_repair','out_of_service') NOT NULL DEFAULT 'good', location VARCHAR(120),
 status ENUM('active','inactive') NOT NULL DEFAULT 'active',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS maintenance (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 equipment_id BIGINT UNSIGNED NOT NULL, description TEXT NOT NULL,
 maintenance_date DATE NOT NULL, cost DECIMAL(10,2) DEFAULT 0,
 status ENUM('scheduled','in_progress','completed') NOT NULL DEFAULT 'scheduled',
 FOREIGN KEY(equipment_id) REFERENCES equipment(id)
);
CREATE TABLE IF NOT EXISTS plan_requests (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 member_id BIGINT UNSIGNED NOT NULL, plan_id BIGINT UNSIGNED NOT NULL,
 note VARCHAR(255) NULL,
 status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
 reviewed_by BIGINT UNSIGNED NULL, reviewed_at DATETIME NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(member_id) REFERENCES members(id), FOREIGN KEY(plan_id) REFERENCES membership_plans(id),
 FOREIGN KEY(reviewed_by) REFERENCES users(id),
 INDEX idx_plan_request_status(status)
);

-- Demo account passwords are all: ChangeMe123!
-- Generate fresh hashes in the backend with: npm run seed
