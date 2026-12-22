const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.NODE_ENV = 'test';
process.env.SERVE_CLIENT = 'false';

const app = require('../index');

function request(server, method, path) {
  const { port } = server.address();
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path, method }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('GET /api/health returns 200 ok', async () => {
  const server = app.listen(0);
  try {
    const res = await request(server, 'GET', '/api/health');
    assert.equal(res.status, 200);
    const json = JSON.parse(res.body);
    assert.equal(json.status, 'ok');
  } finally {
    server.close();
  }
});

test('Removed admin/auth endpoints return 404', async () => {
  const server = app.listen(0);
  try {
    const loginRes = await request(server, 'POST', '/api/auth/login');
    assert.equal(loginRes.status, 404);
    const dashRes = await request(server, 'GET', '/api/dashboard');
    assert.equal(dashRes.status, 404);
  } finally {
    server.close();
  }
});
