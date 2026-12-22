/**
 * Centralised server configuration.
 * No credentials or database tokens are required.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const ROOT_DIR = path.join(__dirname, '..');
const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';
const isTest = NODE_ENV === 'test';

function parseOrigins(value) {
  const localDevOrigins = (!isProduction) ? [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5000',
    'http://127.0.0.1:5000'
  ] : [];
  const origins = [...localDevOrigins];
  if (process.env.RENDER_EXTERNAL_URL) {
    origins.push(process.env.RENDER_EXTERNAL_URL.trim().replace(/\/+$/, ''));
  }
  const configured = (value || (!isProduction ? 'http://localhost:5173' : ''))
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return Array.from(new Set([...origins, ...configured]));
}

function parseTrustProxy(value) {
  if (value === undefined || value === '') return isProduction ? 1 : false;
  if (value === 'true') return true;
  if (value === 'false') return false;
  const asNumber = Number(value);
  return Number.isInteger(asNumber) ? asNumber : value;
}

const config = {
  rootDir: ROOT_DIR,
  env: NODE_ENV,
  isProduction,
  isTest,
  port: Number(process.env.PORT) || 5000,
  allowedOrigins: parseOrigins(process.env.CLIENT_URL),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  clientDistDir: path.join(ROOT_DIR, 'client', 'dist'),
  serveClient: process.env.SERVE_CLIENT
    ? process.env.SERVE_CLIENT === 'true'
    : isProduction,
  apiRateLimit: {
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.API_RATE_LIMIT_MAX) || 600,
  },
};

function isAllowedOrigin(origin, req) {
  if (!origin) return true;

  const normalizedOrigin = origin.trim().replace(/\/+$/, '').toLowerCase();

  if (config.allowedOrigins.some(o => o.toLowerCase().replace(/\/+$/, '') === normalizedOrigin)) {
    return true;
  }

  if (process.env.RENDER_EXTERNAL_URL) {
    const renderUrl = process.env.RENDER_EXTERNAL_URL.trim().replace(/\/+$/, '').toLowerCase();
    if (renderUrl === normalizedOrigin) {
      return true;
    }
  }

  if (req) {
    try {
      const originUrl = new URL(origin);
      const hostHeader = req.get('x-forwarded-host') || req.get('host') || '';
      const incomingHost = hostHeader.split(',')[0].trim().toLowerCase();
      if (incomingHost) {
        if (originUrl.host.toLowerCase() === incomingHost) {
          return true;
        }
        if (originUrl.hostname.toLowerCase() === incomingHost.split(':')[0]) {
          return true;
        }
      }
    } catch {
      // Malformed origin URL
    }
  }

  return false;
}

module.exports = { config, isAllowedOrigin };
