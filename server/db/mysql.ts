import mysql from 'mysql2/promise';
import { config } from '../config';
import { 
  mockCandidates, 
  mockVacancies, 
  mockInterviewSessions, 
  mockResumeParsingResults, 
  mockOffers, 
  mockWhatsAppMessages, 
  mockAuditLogs, 
  mockOnboardingRecords, 
  mockResignations 
} from '../../src/mockData';

export const mysqlConfig = {
  host: config.mysql.host,
  port: config.mysql.port,
  user: config.mysql.user,
  password: config.mysql.password,
  database: config.mysql.database,
  waitForConnections: true,
  connectionLimit: config.mysql.connectionLimit,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000
};

let pool: mysql.Pool | null = null;

export function getPool(): mysql.Pool {
  if (!pool) {
    pool = mysql.createPool(mysqlConfig);
  }
  return pool;
}

export async function pingMySQL(): Promise<{ connected: boolean; latencyMs: number; error?: string }> {
  const start = Date.now();
  try {
    const p = getPool();
    await p.query('SELECT 1');
    return {
      connected: true,
      latencyMs: Date.now() - start
    };
  } catch (err: any) {
    return {
      connected: false,
      latencyMs: Date.now() - start,
      error: err?.message || 'Database ping failed'
    };
  }
}

export async function closeMySQLPool(): Promise<void> {
  if (pool) {
    console.log('[MySQL] Gracefully closing connection pool...');
    await pool.end();
    pool = null;
  }
}

export async function initMySQLDatabase(): Promise<void> {
  // 1. Connect without database to ensure database exists
  const rootConn = await mysql.createConnection({
    host: mysqlConfig.host,
    port: mysqlConfig.port,
    user: mysqlConfig.user,
    password: mysqlConfig.password
  });

  console.log(`[MySQL] Connected to server at ${mysqlConfig.host}:${mysqlConfig.port}`);
  await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${mysqlConfig.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  console.log(`[MySQL] Database \`${mysqlConfig.database}\` verified/created.`);
  await rootConn.end();

  // 2. Connect to the database and create tables
  const dbPool = getPool();

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS candidates (
      id VARCHAR(50) PRIMARY KEY,
      job_id VARCHAR(50),
      name VARCHAR(150) NOT NULL,
      email VARCHAR(150),
      phone VARCHAR(50),
      position_applied VARCHAR(100) NOT NULL,
      education VARCHAR(150),
      license VARCHAR(100),
      experience_years INT DEFAULT 0,
      current_salary VARCHAR(100),
      expected_salary VARCHAR(100),
      agreed_salary VARCHAR(100),
      notice_period_days INT DEFAULT 30,
      earliest_joining VARCHAR(50),
      joining_date VARCHAR(50),
      employer VARCHAR(150),
      city VARCHAR(100),
      address TEXT,
      dob VARCHAR(50),
      notes TEXT,
      skills LONGTEXT,
      photo_url LONGTEXT,
      resume_file_name VARCHAR(255),
      resume_file_size VARCHAR(50),
      resume_score DECIMAL(5,2),
      interview_score DECIMAL(5,2),
      overall_score DECIMAL(5,2),
      status VARCHAR(50) NOT NULL DEFAULT 'Registered',
      consents LONGTEXT,
      salary_record LONGTEXT,
      registered_at VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_status (status),
      INDEX idx_position (position_applied)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS vacancies (
      id VARCHAR(50) PRIMARY KEY,
      title VARCHAR(150) NOT NULL,
      title_hi VARCHAR(150),
      department VARCHAR(150) NOT NULL,
      department_hi VARCHAR(150),
      location VARCHAR(150) NOT NULL,
      type VARCHAR(50) DEFAULT 'Full-time',
      min_experience_years INT DEFAULT 1,
      salary_range VARCHAR(100),
      required_skills LONGTEXT,
      preferred_skills LONGTEXT,
      open_positions INT DEFAULT 1,
      status VARCHAR(50) DEFAULT 'Active',
      job_description LONGTEXT,
      weights LONGTEXT,
      created_date VARCHAR(50),
      closing_date VARCHAR(50),
      INDEX idx_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS interview_sessions (
      candidate_id VARCHAR(50) PRIMARY KEY,
      id VARCHAR(50),
      job_id VARCHAR(50),
      interviewer_name VARCHAR(150),
      interviewer_role VARCHAR(100),
      stage VARCHAR(100),
      scheduled_time VARCHAR(100),
      duration_minutes INT DEFAULT 40,
      mode VARCHAR(50) DEFAULT 'In-person',
      status VARCHAR(50) DEFAULT 'Scheduled',
      media_type VARCHAR(50) DEFAULT 'audio-video',
      recorded_media_url TEXT,
      transcript_en LONGTEXT,
      transcript_hi LONGTEXT,
      ai_summary LONGTEXT,
      answers LONGTEXT,
      ratings LONGTEXT,
      strengths TEXT,
      concerns TEXT,
      recommendation VARCHAR(100),
      next_status VARCHAR(50),
      scorecard LONGTEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS parsing_results (
      candidate_id VARCHAR(50) PRIMARY KEY,
      extracted_name VARCHAR(150),
      extracted_email VARCHAR(150),
      extracted_phone VARCHAR(50),
      extracted_education LONGTEXT,
      extracted_skills LONGTEXT,
      matched_skills LONGTEXT,
      missing_skills LONGTEXT,
      experience_match BOOLEAN DEFAULT TRUE,
      experience_years_found INT DEFAULT 0,
      breakdown LONGTEXT,
      uncertain_findings LONGTEXT,
      excerpt_evidence LONGTEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS offers (
      id VARCHAR(50) PRIMARY KEY,
      candidate_id VARCHAR(50) NOT NULL,
      job_id VARCHAR(50),
      role_title VARCHAR(150) NOT NULL,
      department VARCHAR(150) NOT NULL,
      annual_compensation VARCHAR(100) NOT NULL,
      joining_date VARCHAR(50) NOT NULL,
      location VARCHAR(150) NOT NULL,
      reporting_manager VARCHAR(150) NOT NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'Draft',
      approved_by VARCHAR(150),
      generated_at VARCHAR(50),
      whatsapp_sent_at VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_candidate (candidate_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS onboarding_records (
      candidate_id VARCHAR(50) PRIMARY KEY,
      tasks LONGTEXT,
      joining_date VARCHAR(50),
      accepted_salary VARCHAR(100),
      hr VARCHAR(150),
      policy_acknowledged BOOLEAN DEFAULT FALSE,
      employee_sign_name VARCHAR(150),
      employee_signature LONGTEXT,
      hr_signature LONGTEXT,
      remarks TEXT,
      completed BOOLEAN DEFAULT FALSE,
      completed_at VARCHAR(50),
      updated VARCHAR(50)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS resignations (
      id VARCHAR(50) PRIMARY KEY,
      candidate_id VARCHAR(50) NOT NULL,
      employee_name VARCHAR(150) NOT NULL,
      employee_email VARCHAR(150),
      employee_phone VARCHAR(50),
      position VARCHAR(100) NOT NULL,
      department VARCHAR(150) NOT NULL,
      clinic_branch VARCHAR(150) NOT NULL,
      date_of_joining VARCHAR(50),
      submission_date VARCHAR(50),
      contractual_notice_days INT DEFAULT 60,
      requested_last_working_day VARCHAR(50),
      approved_last_working_day VARCHAR(50),
      reason_category VARCHAR(100) NOT NULL,
      detailed_reason TEXT,
      designated_handover_person VARCHAR(150),
      handover_plan_summary TEXT,
      patient_records_handover_completed BOOLEAN DEFAULT FALSE,
      assets_return_confirmed BOOLEAN DEFAULT FALSE,
      policy_acknowledged BOOLEAN DEFAULT FALSE,
      employee_signature LONGTEXT,
      status VARCHAR(50) NOT NULL DEFAULT 'Pending HR Review',
      hr_remarks TEXT,
      fnf_target_date VARCHAR(50),
      updated_at VARCHAR(50),
      INDEX idx_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS whatsapp_messages (
      id VARCHAR(50) PRIMARY KEY,
      candidate_id VARCHAR(50),
      candidate_name VARCHAR(150),
      candidate_phone VARCHAR(50),
      type VARCHAR(100),
      template_name VARCHAR(100),
      content TEXT,
      sent_at VARCHAR(50),
      delivery_status VARCHAR(50) DEFAULT 'Sent'
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id VARCHAR(50) PRIMARY KEY,
      timestamp VARCHAR(50) NOT NULL,
      user_id VARCHAR(50) NOT NULL,
      user_name VARCHAR(150) NOT NULL,
      role VARCHAR(50) NOT NULL,
      action VARCHAR(100) NOT NULL,
      target VARCHAR(255) NOT NULL,
      details TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(50) PRIMARY KEY,
      email VARCHAR(150) UNIQUE NOT NULL,
      name VARCHAR(150) NOT NULL,
      role VARCHAR(50) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      phone VARCHAR(50),
      created_at VARCHAR(50)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS employee_bank (
      id VARCHAR(50) PRIMARY KEY,
      employee_id VARCHAR(50),
      name VARCHAR(150) NOT NULL,
      phone VARCHAR(50),
      email VARCHAR(150),
      position VARCHAR(100) NOT NULL,
      department VARCHAR(100),
      clinic_branch VARCHAR(100),
      record_type VARCHAR(50) DEFAULT 'Ex-Employee',
      date_of_joining VARCHAR(50),
      last_working_day VARCHAR(50),
      years_of_experience DECIMAL(4,1) DEFAULT 0,
      last_drawn_salary VARCHAR(50),
      reason_for_leaving TEXT,
      performance_rating INT DEFAULT 4,
      rehire_eligible VARCHAR(50) DEFAULT 'Eligible',
      skills TEXT,
      notes TEXT,
      resume_file_name VARCHAR(255),
      resume_url TEXT,
      resume_file_size VARCHAR(50),
      previous_company VARCHAR(150),
      last_contacted_date VARCHAR(50),
      contact_count INT DEFAULT 0,
      created_at VARCHAR(50),
      updated_at VARCHAR(50),
      INDEX idx_eb_pos (position),
      INDEX idx_eb_dept (department),
      INDEX idx_eb_rehire (rehire_eligible)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  console.log('[MySQL] All 11 relational tables verified/created successfully.');

  // 3. Seed initial data if tables are empty
  await seedIfEmpty(dbPool);
}

async function seedIfEmpty(pool: mysql.Pool) {
  // Only initialize essential staff user accounts if empty
  const [usersCount] = await pool.query('SELECT COUNT(*) as cnt FROM users') as any[];
  if (usersCount[0].cnt === 0) {
    console.log('[MySQL] Initializing default staff user accounts for production...');
    const defaultUsers = [
      ['USR-ADMIN-01', 'admin@mpc.clinic', 'Super Admin', 'super_admin', '$2a$10$demoHashForAdminPassword123', '+91 98200 00001', new Date().toISOString()],
      ['USR-HRM-01', 'sunita.rao@mpc.clinic', 'Sunita Rao', 'hr_manager', '$2a$10$demoHashForHRMPassword123', '+91 98200 00002', new Date().toISOString()],
      ['USR-HRE-01', 'priya.nair@mpc.clinic', 'Priya Nair', 'hr_executive', '$2a$10$demoHashForHREPassword123', '+91 98200 00003', new Date().toISOString()],
      ['USR-INT-01', 'dr.patel@mpc.clinic', 'Dr. Sameer Patel', 'interviewer', '$2a$10$demoHashForIntPassword123', '+91 98200 00004', new Date().toISOString()],
      ['USR-MGMT-01', 'management@mpc.clinic', 'Clinical Director', 'management', '$2a$10$demoHashForMgmtPassword123', '+91 98200 00005', new Date().toISOString()]
    ];
    for (const u of defaultUsers) {
      await pool.query(
        `INSERT INTO users (id, email, name, role, password_hash, phone, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        u
      );
    }
  }

  console.log('[MySQL] Database seed verification complete: clean production state.');
}

