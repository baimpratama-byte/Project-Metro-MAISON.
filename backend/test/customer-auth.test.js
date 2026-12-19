import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import session from 'express-session';
import { createApp } from '../app.js';
import { hashPassword, cekPassword } from '../auth.js';

class FakeDatabase {
  constructor(users = []) {
    this.users = users;
    this.nextId = Math.max(0, ...users.map((user) => user.id_user)) + 1;
  }

  async execute(sql, params = []) {
    const query = sql.replace(/\s+/g, ' ').trim();
    if (query.startsWith('INSERT INTO pengguna')) {
      const [id_role, nama_lengkap, username, password] = params;
      if (this.users.some((user) => user.username === username)) {
        const error = new Error('Duplicate username');
        error.code = 'ER_DUP_ENTRY';
        throw error;
      }
      this.users.push({
        id_user: this.nextId++, id_role, nama_lengkap, username, password, status_aktif: 1,
      });
      return [{ insertId: this.nextId - 1 }, []];
    }
    if (query.includes('WHERE u.username = ?')) {
      const user = this.users.find((item) =>
        item.username === params[0] && (params[1] === undefined || item.id_role === params[1]));
      return [[user ? this.withRole(user) : undefined].filter(Boolean), []];
    }
    if (query.includes('WHERE u.id_user = ? AND u.status_aktif = 1')) {
      const user = this.users.find((item) => item.id_user === params[0] && item.status_aktif);
      return [[user ? this.withRole(user) : undefined].filter(Boolean), []];
    }
    if (query.startsWith('SELECT password FROM pengguna')) {
      const user = this.users.find((item) => item.id_user === params[0] && item.id_role === params[1]);
      return [[user ? { password: user.password } : undefined].filter(Boolean), []];
    }
    if (query.startsWith('UPDATE pengguna SET password = ?')) {
      const user = this.users.find((item) => item.id_user === params[1] && item.id_role === params[2]);
      if (user) user.password = params[0];
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (query.startsWith('UPDATE pengguna SET nama_lengkap = ?, username = ?')) {
      const user = this.users.find((item) => item.id_user === params[2] && item.id_role === params[3]);
      if (user) [user.nama_lengkap, user.username] = params;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (query.startsWith('SELECT u.id_user, u.nama_lengkap, u.username, u.id_role')) {
      const user = this.users.find((item) => item.id_user === params[0]);
      return [[user ? this.withRole(user) : undefined].filter(Boolean), []];
    }
    throw new Error(`Unexpected SQL in auth test database: ${query}`);
  }

  withRole(user) {
    const roles = { 1: 'Admin', 2: 'Kasir', 3: 'Owner', 4: 'Pelanggan' };
    return { ...user, nama_role: roles[user.id_role] };
  }
}

async function startTestApp(t, database) {
  const app = createApp({
    database,
    sessionStore: new session.MemoryStore(),
    sessionSecret: 'test-secret-with-more-than-thirty-two-characters',
    authRateLimit: 20,
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

async function request(baseUrl, route, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    response,
    data: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  };
}

test('customer registration and username/password profile lifecycle follow the schema', async (t) => {
  const database = new FakeDatabase();
  const baseUrl = await startTestApp(t, database);

  const invalidRole = await request(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: {
      nama_lengkap: 'Test Customer',
      username: 'test-customer',
      password: 'password-123',
      konfirmasi_password: 'password-123',
      id_role: 1,
    },
  });
  assert.equal(invalidRole.response.status, 400);
  assert.equal(database.users.length, 0);

  const registration = await request(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: {
      nama_lengkap: 'Test Customer',
      username: 'test-customer',
      password: 'password-123',
      konfirmasi_password: 'password-123',
    },
  });
  assert.equal(registration.response.status, 201);
  assert.equal(database.users[0].id_role, 4);
  assert.equal(database.users[0].username, 'test-customer');
  assert.notEqual(database.users[0].password, 'password-123');
  assert.equal(await cekPassword('password-123', database.users[0].password), true);

  const login = await request(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { username: 'test-customer', password: 'password-123' },
  });
  assert.equal(login.response.status, 200);
  assert.equal(login.data.user.id_role, 4);
  assert.equal(login.data.user.username, 'test-customer');
  assert.equal(Object.hasOwn(login.data.user, 'email'), false);
  const secondSession = await request(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { username: 'test-customer', password: 'password-123' },
  });
  assert.equal(secondSession.response.status, 200);

  const profile = await request(baseUrl, '/api/customer/profile', { cookie: login.cookie });
  assert.equal(profile.response.status, 200);
  assert.equal(profile.data.user.username, 'test-customer');

  const updated = await request(baseUrl, '/api/customer/profile', {
    method: 'PUT',
    cookie: login.cookie,
    body: { nama_lengkap: 'Updated Customer', username: 'updated-customer' },
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.data.user.nama_lengkap, 'Updated Customer');

  const invalidEmailField = await request(baseUrl, '/api/customer/profile', {
    method: 'PUT',
    cookie: login.cookie,
    body: { nama_lengkap: 'Updated Customer', username: 'updated-customer', email: 'not-stored@example.test' },
  });
  assert.equal(invalidEmailField.response.status, 400);

  const changedPassword = await request(baseUrl, '/api/customer/change-password', {
    method: 'PATCH',
    cookie: login.cookie,
    body: {
      password_saat_ini: 'password-123',
      password_baru: 'password-456',
      konfirmasi_password: 'password-456',
    },
  });
  assert.equal(changedPassword.response.status, 200);

  const loggedOutProfile = await request(baseUrl, '/api/customer/profile', { cookie: login.cookie });
  assert.equal(loggedOutProfile.response.status, 401);
  const revokedProfile = await request(baseUrl, '/api/customer/profile', { cookie: secondSession.cookie });
  assert.equal(revokedProfile.response.status, 401);
  const loginAgain = await request(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { username: 'updated-customer', password: 'password-456' },
  });
  assert.equal(loginAgain.response.status, 200);
  const logout = await request(baseUrl, '/api/auth/logout', { method: 'POST', cookie: loginAgain.cookie });
  assert.equal(logout.response.status, 200);
  const afterLogout = await request(baseUrl, '/api/customer/profile', { cookie: loginAgain.cookie });
  assert.equal(afterLogout.response.status, 401);
});

test('customer endpoints reject staff accounts and unauthenticated requests', async (t) => {
  const database = new FakeDatabase([{
    id_user: 1,
    id_role: 2,
    nama_lengkap: 'Test Cashier',
    username: 'cashier',
    password: await hashPassword('cashier-password'),
    status_aktif: 1,
  }]);
  const baseUrl = await startTestApp(t, database);

  const unauthenticated = await request(baseUrl, '/api/customer/profile');
  assert.equal(unauthenticated.response.status, 401);

  const cashierLogin = await request(baseUrl, '/login', {
    method: 'POST',
    body: { username: 'cashier', password: 'cashier-password' },
  });
  assert.equal(cashierLogin.response.status, 200);

  const forbiddenProfile = await request(baseUrl, '/api/customer/profile', { cookie: cashierLogin.cookie });
  assert.equal(forbiddenProfile.response.status, 403);

  const forbiddenStaffRegistration = await request(baseUrl, '/register', {
    method: 'POST',
    cookie: cashierLogin.cookie,
    body: { nama_lengkap: 'New Staff', username: 'new-staff', password: 'password-123', id_role: 1 },
  });
  assert.equal(forbiddenStaffRegistration.response.status, 403);
});
