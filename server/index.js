const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const { config, isAllowedOrigin } = require('./config');

const app = express();

// Trust reverse proxy if configured (crucial for accurate client IP in rate limiting)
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
  crossOriginEmbedderPolicy: false,
}));

// CORS Configuration
app.use(cors((req, callback) => {
  const origin = req.get('origin');
  if (!origin) {
    return callback(null, { origin: false });
  }
  if (isAllowedOrigin(origin, req)) {
    return callback(null, { origin: true });
  }
  callback(new Error('CORS origin not allowed: ' + origin));
}));

// General Rate Limiting
const generalLimiter = rateLimit({
  windowMs: config.apiRateLimit.windowMs,
  max: config.apiRateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});

app.use('/api/', generalLimiter);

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
    // The site is one page. Anything else gets the same page with an honest 404,
    // so that search engines and Canopy can tell a missing page from a real one.
    if (req.path !== '/' && req.path !== '/index.html') res.status(404);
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
