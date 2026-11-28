import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const isProduction = process.env.NODE_ENV === 'production';

export const config = {
  isProduction,
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  jwtSecret: process.env.JWT_SECRET || (isProduction ? '' : 'mpc_clinic_jwt_secret_bandra_2026_dev_key'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  corsOrigins: process.env.CORS_ORIGINS 
    ? process.env.CORS_ORIGINS.split(',').map(s => s.trim()) 
    : ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:3000', 'http://127.0.0.1:5173', 'http://127.0.0.1:5174'],
  uploadDir: path.resolve(__dirname, '../uploads'),
  staticDistDir: path.resolve(__dirname, '../../dist'),
  groq: {
    apiKey: process.env.GROQ_API_KEY || '',
    model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || ''
  },
  clinicName: process.env.CLINIC_NAME || 'My Pain Clinic Global',
  clinicBranch: process.env.CLINIC_BRANCH || 'Bandra Clinic, Mumbai',
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 mins
    max: parseInt(process.env.RATE_LIMIT_MAX || '600', 10), // 600 requests per 15 min window
    authMax: parseInt(process.env.RATE_LIMIT_AUTH_MAX || '30', 10) // 30 login attempts per 15 mins
  },
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: parseInt(process.env.MYSQL_PORT || '3306', 10),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'mpc_hr_portal',
    connectionLimit: parseInt(process.env.MYSQL_CONNECTION_LIMIT || '20', 10),
    connectTimeout: parseInt(process.env.MYSQL_CONNECT_TIMEOUT || '10000', 10)
  }
};

// Validate critical secrets in production
if (isProduction && !process.env.JWT_SECRET) {
  console.warn('\x1b[33m%s\x1b[0m', '⚠️ [SECURITY WARNING] JWT_SECRET is not explicitly set in production environment! Using fallback key is not recommended for production.');
}
