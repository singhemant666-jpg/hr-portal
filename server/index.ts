import express from 'express';
import os from 'os';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { db } from './data/db';
import { initMySQLDatabase, pingMySQL, closeMySQLPool } from './db/mysql';

import authRoutes from './routes/auth';
import candidateRoutes from './routes/candidates';
import vacancyRoutes from './routes/vacancies';
import interviewRoutes from './routes/interviews';
import salaryRoutes from './routes/salary';
import offerRoutes from './routes/offers';
import onboardingRoutes from './routes/onboarding';
import resignationRoutes from './routes/resignation';
import whatsappRoutes from './routes/whatsapp';
import auditRoutes from './routes/audit';
import analyticsRoutes from './routes/analytics';
import uploadRoutes from './routes/upload';
import screeningRoutes from './routes/screening';
import employeeBankRoutes from './routes/employeeBank';

const app = express();

// Disable x-powered-by header
app.disable('x-powered-by');

// 1. Security Headers (Helmet)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "http:", "https:"],
      connectSrc: ["'self'", "http:", "https:", "ws:", "wss:"],
      mediaSrc: ["'self'", "data:", "blob:", "http:", "https:"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: null
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// 2. Gzip / Brotli Compression
app.use(compression({
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  }
}));

// 3. CORS Configuration
const allowedOrigins = config.corsOrigins;
app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser requests or matching origins
    if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      return callback(null, true);
    }
    return callback(null, true); // Permissive in hybrid deployment; restricted via auth token
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-user-role', 'x-user-name']
}));

// 4. Rate Limiting
const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too Many Requests',
    message: 'Too many requests created from this IP, please try again after 15 minutes.'
  }
});

const authLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too Many Login Attempts',
    message: 'Too many authentication attempts, please try again after 15 minutes.'
  }
});

app.use('/api/', apiLimiter);
app.use('/api/auth/login', authLimiter);

// 5. Body Parsing with Limits (supports camera snapshots and canvas signatures)
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// 6. Static Uploads Serving
const uploadsPath = path.resolve(__dirname, '../uploads');
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}
app.use('/uploads', express.static(uploadsPath, {
  maxAge: '7d',
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
}));

// 7. Comprehensive Health & Readiness Check Endpoint
const handleHealth = async (_req: express.Request, res: express.Response) => {
  const mysqlPing = await pingMySQL();
  const mem = process.memoryUsage();
  const nets = os.networkInterfaces();
  let lanIp = 'localhost';
  const candidates: { name: string; addr: string; score: number }[] = [];
  for (const name of Object.keys(nets)) {
    const lowerName = name.toLowerCase();
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        let score = 0;
        if (lowerName.includes('wi-fi') || lowerName.includes('wifi') || lowerName.includes('wlan') || lowerName.includes('wireless')) score += 50;
        if (net.address.startsWith('192.168.')) score += 30;
        else if (net.address.startsWith('10.')) score += 20;
        if (lowerName.includes('vethernet') || lowerName.includes('wsl') || lowerName.includes('hyper-v') || lowerName.includes('virtual') || lowerName.includes('vmware')) score -= 100;
        candidates.push({ name, addr: net.address, score });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length > 0) {
    lanIp = candidates[0].addr;
  }

  const healthData = {
    status: mysqlPing.connected ? 'ok' : 'degraded',
    service: 'MPC Global Master HR Portal API',
    clinic: config.clinicName,
    branch: config.clinicBranch,
    environment: config.env,
    lanIp,
    port: config.port,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      engine: 'MySQL (MariaDB 10.4)',
      databaseName: config.mysql.database,
      connected: mysqlPing.connected,
      latencyMs: mysqlPing.latencyMs,
      error: mysqlPing.error || null
    },
    system: {
      memoryRssMb: Math.round(mem.rss / 1024 / 1024),
      memoryHeapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      nodeVersion: process.version
    },
    counts: {
      candidates: db.candidates.length,
      vacancies: db.vacancies.length,
      interviews: Object.keys(db.interviewSessions).length,
      offers: db.offers.length,
      onboarding: Object.keys(db.onboardingRecords).length,
      resignations: db.resignations.length,
      employeeBank: db.employeeBank.length,
      whatsapp: db.whatsappMessages.length,
      auditLogs: db.auditLogs.length
    }
  };

  const statusCode = mysqlPing.connected ? 200 : 503;
  res.status(statusCode).json(healthData);
};

app.get('/health', handleHealth);
app.get('/api/health', handleHealth);

// 8. Mount Core API Routes
app.use('/api/auth', authRoutes);
app.use('/api/candidates', candidateRoutes);
app.use('/api/vacancies', vacancyRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/salary', salaryRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/resignation', resignationRoutes);
app.use('/api/employee-bank', employeeBankRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/screening', screeningRoutes);

// 9. API 404 Handler (Avoids falling through to HTML for missing API routes)
app.use('/api', (_req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: 'The requested API endpoint does not exist.'
  });
});

// 10. Production Single-Port Serving (Static React SPA Assets & HTML Fallback)
const distPath = config.staticDistDir;
const indexHtmlPath = path.join(distPath, 'index.html');

if (fs.existsSync(indexHtmlPath)) {
  console.log(`[Production Static] Serving frontend build from: ${distPath}`);
  
  // Serve static assets with long-term caching
  app.use('/assets', express.static(path.join(distPath, 'assets'), {
    maxAge: '1y',
    immutable: true
  }));

  // Serve root static files (favicon, logo, robots, etc.)
  app.use(express.static(distPath, {
    maxAge: '1d',
    index: false
  }));

  // SPA Fallback for client-side navigation
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/uploads')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.sendFile(indexHtmlPath);
    }
    next();
  });
}

// 11. Global Centralized Error Handler (Mask internal details in production)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[API Server Error]:', err);
  
  const isProd = config.isProduction;
  const status = err.status || err.statusCode || 500;
  
  res.status(status).json({
    error: status === 400 ? 'Bad Request' : 'Internal Server Error',
    message: isProd && status === 500 
      ? 'An unexpected error occurred. Please contact MPC Global HR operations.' 
      : (err.message || 'Unknown error occurred')
  });
});

// 12. Startup & Lifecycle Management
async function startServer() {
  try {
    console.log('[Startup] Initializing MySQL connection & verifying schema...');
    await initMySQLDatabase();
    await db.loadFromMySQL();
    console.log('[Startup] MySQL tables and data loaded successfully.');
  } catch (err: any) {
    console.error('[Startup Error] MySQL initialization failed, operating with fallback:', err?.message || err);
  }

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`====================================================`);
    console.log(`🚀 MPC Global HR Portal Production Server Live`);
    console.log(`🌐 Port: http://localhost:${config.port}`);
    console.log(`🗄️ MySQL: ${config.mysql.host}:${config.mysql.port} -> ${config.mysql.database}`);
    console.log(`🏥 Clinic: ${config.clinicName} (${config.clinicBranch})`);
    console.log(`🔒 Security: Helmet, Compression & Rate-Limiting Active`);
    console.log(`====================================================`);
  });

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`[Server] Port ${config.port} is already actively listening. Utilizing existing instance.`);
    } else {
      console.error('[Server Error]:', err);
    }
  });

  // Graceful Shutdown Handler
  const handleShutdown = async (signal: string) => {
    console.log(`\n[Server] Received ${signal}. Commencing graceful shutdown...`);
    db.flush();
    await closeMySQLPool();
    server.close(() => {
      console.log('[Server] HTTP listener closed. Process exit complete.');
      process.exit(0);
    });

    // Force terminate if graceful shutdown hangs
    setTimeout(() => {
      console.error('[Server] Forcefully terminating after timeout.');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGINT', () => handleShutdown('SIGINT'));
  process.on('SIGTERM', () => handleShutdown('SIGTERM'));

  process.on('unhandledRejection', (reason, promise) => {
    console.error('[Process] Unhandled Rejection at:', promise, 'reason:', reason);
  });

  process.on('uncaughtException', (error) => {
    console.error('[Process] Uncaught Exception:', error);
  });
}

startServer();

export default app;
