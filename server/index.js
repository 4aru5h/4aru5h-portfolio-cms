const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const session = require('express-session');
// SQLiteStore loaded dynamically below
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const { config, validateConfig, isAllowedOrigin } = require('./config');
const { initializeDatabase } = require('./database/schema');
const { ensureAdminUser } = require('./auth/admin');
const { csrfProtection } = require('./middleware/csrf');

// Validate environment variables & config
validateConfig();

// Initialize database schema & migrations
initializeDatabase()
  .then(async () => {
    try {
      const { seedDatabase } = require('./database/seed');
      await seedDatabase();
    } catch (err) {
      console.warn('Auto-seed check skipped or encountered issue:', err.message);
    }
    await ensureAdminUser();
  })
  .catch((err) => {
    console.warn('Database initialization warning:', err.message);
  });

// Route imports
const authRoutes = require('./routes/auth');
const contentRoutes = require('./routes/content');
const skillRoutes = require('./routes/skills');
const categoryRoutes = require('./routes/categories');
const certRoutes = require('./routes/certifications');
const experienceRoutes = require('./routes/experiences');
const projectRoutes = require('./routes/projects');
const blogRoutes = require('./routes/blog');
const settingsRoutes = require('./routes/settings');
const navigationRoutes = require('./routes/navigation');
const sectionRoutes = require('./routes/sections');
const dashboardRoutes = require('./routes/dashboard');

const app = express();

// Trust reverse proxy if configured (crucial for accurate client IP in rate limiting & secure cookies)
if (config.trustProxy) {
  app.set('trust proxy', config.trustProxy);
}

// Security Middleware: Helmet with customized CSP for client scripts & styles
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      connectSrc: ["'self'", ...config.allowedOrigins],
    }
  },
  crossOriginEmbedderPolicy: false
}));

// CORS Configuration
app.use(cors((req, callback) => {
  const origin = req.get('origin');
  if (!origin) {
    return callback(null, { origin: false });
  }
  if (isAllowedOrigin(origin, req)) {
    return callback(null, { origin: true, credentials: true });
  }
  callback(new Error('CORS origin not allowed: ' + origin));
}));

// Body Parsing with sensible payload limits
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Ensure upload directory exists and serve
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

// Ensure session directory exists
if (!fs.existsSync(config.sessionDir)) {
  fs.mkdirSync(config.sessionDir, { recursive: true });
}

// Session Configuration
let sessionStore;
try {
  const SQLiteStore = require('connect-sqlite3')(session);
  sessionStore = new SQLiteStore({
    dir: config.sessionDir,
    db: 'sessions.db'
  });
} catch (e) {
  // MemoryStore fallback
}

app.use(session({
  store: sessionStore,
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: config.sessionMaxAgeMs,
    httpOnly: true,
    sameSite: config.isProduction ? 'strict' : 'lax',
    secure: config.isProduction
  }
}));

// General Rate Limiting
const generalLimiter = rateLimit({
  windowMs: config.apiRateLimit.windowMs,
  max: config.apiRateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});

// Authentication Rate Limiting
const authLimiter = rateLimit({
  windowMs: config.loginRateLimit.windowMs,
  max: config.loginRateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts, please try again in 15 minutes.' }
});

// Apply rate limits
app.use('/api/', generalLimiter);
app.use('/api/auth/login', authLimiter);

// CSRF Protection across all API routes
app.use('/api/', csrfProtection);

// API Routes Mount
app.use('/api/auth', authRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/certifications', certRoutes);
app.use('/api/experiences', experienceRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/blog', blogRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/navigation', navigationRoutes);
app.use('/api/sections', sectionRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve static frontend in production (or when SERVE_CLIENT=true)
if (config.serveClient && fs.existsSync(config.clientDistDir)) {
  // Hashed Vite assets: immutable 1-year cache
  app.use(
    '/assets',
    express.static(path.join(config.clientDistDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
    })
  );
  // Static public files (PDF, OG card, icons, SVGs): 1-day cache; let index.html fall through
  app.use(
    express.static(config.clientDistDir, {
      index: false,
      maxAge: '1d',
    })
  );
  // HTML entry: always revalidate
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.clientDistDir, 'index.html'));
  });
}

// 404 handler for API routes
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Global Error Handling Middleware
app.use((err, req, res, next) => {
  if (err.message && err.message.startsWith('CORS origin not allowed')) {
    return res.status(403).json({ error: err.message });
  }
  console.error('Server error:', err);
  res.status(err.status || 500).json({
    error: config.isProduction ? 'Internal Server Error' : err.message || 'Internal Server Error'
  });
});

// Start Server if run directly
if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`Server is running on port ${config.port} (${config.env})`);
  });
}

module.exports = app;
