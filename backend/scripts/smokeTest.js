/**
 * Boots the Express app in memory (no database, no .env) and checks that it
 * answers. Used by CI to catch broken requires, bad middleware wiring and
 * routing errors before Vercel deploys the backend.
 */
const assert = require('assert');
const http = require('http');

const app = require('../src/app');

function request(server, path) {
  const { port } = server.address();
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path, timeout: 5000 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('timeout', () => req.destroy(new Error(`Timed out: GET ${path}`)));
    req.on('error', reject);
  });
}

async function main() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const health = await request(server, '/api/health');
    assert.strictEqual(health.status, 200, `GET /api/health returned ${health.status}`);
    assert.strictEqual(JSON.parse(health.body).success, true, 'GET /api/health should report success');

    // Admin routes are mounted before the DB-backed maintenance middleware, so this
    // exercises routing and auth wiring without a database: no session must mean 401.
    const guarded = await request(server, '/api/admin/stats');
    assert.strictEqual(guarded.status, 401, `GET /api/admin/stats without a session returned ${guarded.status}, expected 401`);

    console.log('Backend smoke test passed: /api/health 200, /api/admin/stats 401 without a session.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
