import express from 'express';
import session from 'express-session';
import { rateLimit } from 'express-rate-limit';
import { db } from './db.js';
import { createAddressRouter } from './addresses.js';
import {
  authGeneration,
  cekPassword,
  daftarUser,
  hashPassword,
  createAuthMiddleware,
  invalidateUserSessions,
} from './auth.js';
import { createCartRouter } from './cart.js';
import { createCatalogRouter } from './catalog.js';
import { createCheckoutRouter } from './checkout.js';
import { createPaymentRouter, createPaymentWebhookRouter } from './payment.js';
import { createOrderRouter } from './orders.js';
import {
  hasOnlyFields,
  isValidName,
  isValidPassword,
} from './validators.js';

const CUSTOMER_ROLE_ID = 4;
const SESSION_COOKIE_NAME = 'connect.sid';
const SESSION_MAX_AGE = 8 * 60 * 60 * 1000;

function publicCustomer(user) {
  return {
    id_user: user.id_user,
    nama_lengkap: user.nama_lengkap,
    username: user.username,
    id_role: user.id_role,
    nama_role: user.nama_role,
  };
}

function createSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenerateError) => {
      if (regenerateError) return reject(regenerateError);
      req.session.id_user = user.id_user;
      req.session.auth_generation = authGeneration(user.id_user);
      req.session.save((saveError) => {
        if (saveError) return reject(saveError);
        resolve();
      });
    });
  });
}

function destroySession(req) {
  return new Promise((resolve, reject) => {
    if (!req.session) return resolve();
    req.session.destroy((err) => (err ? reject(err) : resolve()));
  });
}

function clearSessionCookie(res, secure, sameSite) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    sameSite,
    secure,
  });
}

function invalidBody(res, message) {
  return res.status(400).json({ message });
}

function duplicateEntry(err) {
  return err?.code === 'ER_DUP_ENTRY';
}

export function createApp({
  database = db,
  sessionStore,
  sessionSecret = process.env.SESSION_SECRET,
  secureCookies = process.env.NODE_ENV === 'production',
  cookieSameSite = process.env.SESSION_COOKIE_SAME_SITE || 'lax',
  corsOrigins = (process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean),
  authRateLimit = 10,
} = {}) {
  if (typeof sessionSecret !== 'string' || sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET wajib berisi minimal 32 karakter');
  }
  if (!['lax', 'strict', 'none'].includes(cookieSameSite)) {
    throw new Error('SESSION_COOKIE_SAME_SITE harus lax, strict, atau none');
  }
  if (cookieSameSite === 'none' && !secureCookies) {
    throw new Error('SESSION_COOKIE_SAME_SITE=none memerlukan cookie Secure');
  }

  const app = express();
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use((req, res, next) => {
    const origin = req.get('Origin');
    if (origin && corsOrigins.includes(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Access-Control-Allow-Credentials', 'true');
      res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.vary('Origin');
      if (req.method === 'OPTIONS') return res.sendStatus(204);
    } else if (req.method === 'OPTIONS') {
      return res.status(403).json({ message: 'Origin tidak diizinkan' });
    }
    next();
  });
  const authMiddleware = createAuthMiddleware(database);
  const { wajibLogin, wajibAdmin, wajibPelanggan } = authMiddleware;

  app.use(express.json({ limit: '16kb' }));
  app.use(session({
    name: SESSION_COOKIE_NAME,
    ...(sessionStore ? { store: sessionStore } : {}),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: cookieSameSite,
      secure: secureCookies,
      maxAge: SESSION_MAX_AGE,
    },
  }));

  app.use('/api', createCatalogRouter(database));
  app.use('/api/cart', createCartRouter(database, authMiddleware));
  app.use('/api/checkout', createCheckoutRouter(database, authMiddleware));
  app.use('/api/payments', createPaymentRouter(database, authMiddleware));
  app.use('/api/payments/webhook', createPaymentWebhookRouter(database));
  app.use('/api/customer/addresses', createAddressRouter(database, authMiddleware));
  app.use('/api/customer', createOrderRouter(database, authMiddleware));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authRateLimit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Terlalu banyak percobaan. Coba lagi beberapa saat.' },
  });

  app.post('/api/auth/register', authLimiter, async (req, res) => {
    const allowed = ['nama_lengkap', 'username', 'password', 'konfirmasi_password'];
    if (!hasOnlyFields(req.body, allowed)) {
      return invalidBody(res, 'Request tidak valid atau berisi field yang tidak didukung');
    }

    const { nama_lengkap, username, password, konfirmasi_password } = req.body;
    if (!isValidName(nama_lengkap)) {
      return invalidBody(res, 'nama_lengkap wajib berisi 1-100 karakter');
    }
    if (typeof username !== 'string' || !username.trim() || username.trim().length > 50) {
      return invalidBody(res, 'username wajib berisi 1-50 karakter');
    }
    if (!isValidPassword(password)) {
      return invalidBody(res, 'Password wajib terdiri dari 8-128 karakter');
    }
    if (password !== konfirmasi_password) {
      return invalidBody(res, 'Konfirmasi password tidak cocok');
    }

    try {
      await database.execute(
        `INSERT INTO pengguna (id_role, nama_lengkap, username, password)
         VALUES (?, ?, ?, ?)`,
        [CUSTOMER_ROLE_ID, nama_lengkap.trim(), username.trim(), await hashPassword(password)],
      );
    } catch (err) {
      if (duplicateEntry(err)) return res.status(409).json({ message: 'Username sudah dipakai' });
      throw err;
    }

    res.status(201).json({ message: 'Registrasi pelanggan berhasil' });
  });

  const login = async (req, res, customerOnly) => {
    if (!hasOnlyFields(req.body, ['username', 'password'])) {
      return invalidBody(res, 'Kirim username dan password saja');
    }
    const { username, password } = req.body;
    if (typeof username !== 'string' || !username.trim()
        || typeof password !== 'string' || password.length === 0 || password.length > 128) {
      return invalidBody(res, 'Username atau password tidak valid');
    }

    const roleCondition = customerOnly ? ' AND u.id_role = ?' : '';
    const params = customerOnly
      ? [username.trim(), CUSTOMER_ROLE_ID]
      : [username.trim()];
    const [rows] = await database.execute(
      `SELECT u.id_user, u.nama_lengkap, u.username, u.password,
              u.status_aktif, u.id_role, r.nama_role
       FROM pengguna u JOIN peran r ON r.id_role = u.id_role
       WHERE u.username = ?${roleCondition}`,
      params,
    );
    const user = rows[0];
    if (!user || !(await cekPassword(password, user.password)) || !user.status_aktif) {
      return res.status(401).json({ message: 'Username atau password salah' });
    }

    await createSession(req, user);
    res.json({
      message: 'Login berhasil',
      user: customerOnly ? publicCustomer(user) : {
        id_user: user.id_user,
        username: user.username,
        id_role: user.id_role,
        nama_role: user.nama_role,
      },
    });
  };

  app.post('/api/auth/login', authLimiter, (req, res) => login(req, res, true));
  app.post('/login', authLimiter, (req, res) => login(req, res, false));

  app.post('/api/auth/logout', async (req, res) => {
    await destroySession(req);
    clearSessionCookie(res, secureCookies, cookieSameSite);
    res.json({ message: 'Logout berhasil' });
  });
  app.post('/logout', async (req, res) => {
    await destroySession(req);
    clearSessionCookie(res, secureCookies, cookieSameSite);
    res.json({ message: 'Logout berhasil' });
  });

  app.post('/register', wajibLogin, wajibAdmin, async (req, res) => {
    const result = await daftarUser(req.body ?? {}, database);
    res.status(result.status).json({ message: result.message });
  });

  app.get('/profile', wajibLogin, (req, res) => res.json(req.user));
  app.get('/api/customer/profile', wajibLogin, wajibPelanggan, (req, res) => {
    res.json({ user: publicCustomer(req.user) });
  });

  app.put('/api/customer/profile', wajibLogin, wajibPelanggan, async (req, res) => {
    if (!hasOnlyFields(req.body, ['nama_lengkap', 'username'])) {
      return invalidBody(res, 'Hanya nama_lengkap dan username yang dapat diubah');
    }
    const { nama_lengkap, username } = req.body;
    if (!isValidName(nama_lengkap)) return invalidBody(res, 'nama_lengkap wajib berisi 1-100 karakter');
    if (typeof username !== 'string' || !username.trim() || username.trim().length > 50) {
      return invalidBody(res, 'username wajib berisi 1-50 karakter');
    }

    try {
      await database.execute(
        `UPDATE pengguna SET nama_lengkap = ?, username = ?
         WHERE id_user = ? AND id_role = ?`,
        [nama_lengkap.trim(), username.trim(), req.user.id_user, CUSTOMER_ROLE_ID],
      );
    } catch (err) {
      if (duplicateEntry(err)) return res.status(409).json({ message: 'Username sudah dipakai' });
      throw err;
    }
    const [rows] = await database.execute(
      `SELECT u.id_user, u.nama_lengkap, u.username, u.id_role, r.nama_role
       FROM pengguna u JOIN peran r ON r.id_role = u.id_role
       WHERE u.id_user = ? AND u.id_role = ?`,
      [req.user.id_user, CUSTOMER_ROLE_ID],
    );
    res.json({ message: 'Profil berhasil diperbarui', user: publicCustomer(rows[0]) });
  });

  app.get('/api/customers/me', wajibLogin, wajibPelanggan, (req, res) => res.json(req.user));
  app.patch('/api/customers/me', wajibLogin, wajibPelanggan, async (req, res) => {
    const body = req.body;
    if (!hasOnlyFields(body, ['nama_lengkap', 'username'])) {
      return invalidBody(res, 'Hanya nama_lengkap dan username yang dapat diubah');
    }
    const fields = [];
    const values = [];
    if (Object.prototype.hasOwnProperty.call(body, 'nama_lengkap')) {
      if (!isValidName(body.nama_lengkap)) return invalidBody(res, 'nama_lengkap wajib berisi 1-100 karakter');
      fields.push('nama_lengkap = ?');
      values.push(body.nama_lengkap.trim());
    }
    if (Object.prototype.hasOwnProperty.call(body, 'username')) {
      if (typeof body.username !== 'string' || !body.username.trim() || body.username.trim().length > 50) {
        return invalidBody(res, 'username wajib berisi 1-50 karakter');
      }
      fields.push('username = ?');
      values.push(body.username.trim());
    }
    if (fields.length === 0) return invalidBody(res, 'Isi field yang akan diubah');

    try {
      await database.execute(
        `UPDATE pengguna SET ${fields.join(', ')} WHERE id_user = ? AND id_role = ?`,
        [...values, req.user.id_user, CUSTOMER_ROLE_ID],
      );
    } catch (err) {
      if (duplicateEntry(err)) return res.status(409).json({ message: 'Username sudah dipakai' });
      throw err;
    }
    const [rows] = await database.execute(
      `SELECT u.id_user, u.nama_lengkap, u.username, u.id_role, r.nama_role
       FROM pengguna u JOIN peran r ON r.id_role = u.id_role
       WHERE u.id_user = ?`,
      [req.user.id_user],
    );
    res.json({ message: 'Profil berhasil diperbarui', user: rows[0] });
  });

  const changePassword = async (req, res) => {
    if (!hasOnlyFields(req.body, ['password_saat_ini', 'password_baru', 'konfirmasi_password'])) {
      return invalidBody(res, 'Request perubahan password tidak valid');
    }
    const { password_saat_ini, password_baru, konfirmasi_password } = req.body;
    if (typeof password_saat_ini !== 'string' || password_saat_ini.length > 128
        || !isValidPassword(password_baru)) {
      return invalidBody(res, 'Password saat ini dan password baru yang valid wajib diisi');
    }
    if (password_baru !== konfirmasi_password) return invalidBody(res, 'Konfirmasi password tidak cocok');
    if (password_saat_ini === password_baru) {
      return invalidBody(res, 'Password baru harus berbeda dari password saat ini');
    }

    const [rows] = await database.execute(
      'SELECT password FROM pengguna WHERE id_user = ? AND id_role = ?',
      [req.user.id_user, CUSTOMER_ROLE_ID],
    );
    if (!rows[0] || !(await cekPassword(password_saat_ini, rows[0].password))) {
      return res.status(401).json({ message: 'Password saat ini salah' });
    }

    const [result] = await database.execute(
      'UPDATE pengguna SET password = ? WHERE id_user = ? AND id_role = ?',
      [await hashPassword(password_baru), req.user.id_user, CUSTOMER_ROLE_ID],
    );
    if (result.affectedRows !== 1) return res.status(401).json({ message: 'Akun pelanggan tidak lagi tersedia' });
    invalidateUserSessions(req.user.id_user);
    await destroySession(req);
    clearSessionCookie(res, secureCookies, cookieSameSite);
    res.json({ message: 'Password berhasil diubah. Silakan login kembali.' });
  };

  app.patch('/api/customer/change-password', authLimiter, wajibLogin, wajibPelanggan, changePassword);
  app.patch('/api/customers/me/password', authLimiter, wajibLogin, wajibPelanggan, changePassword);

  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'JSON request tidak valid' });
    }
    if (err.status === 413) return res.status(413).json({ message: 'Ukuran request terlalu besar' });
    console.error(err);
    if (res.headersSent) return next(err);
    res.status(500).json({ message: 'Terjadi kesalahan di server' });
  });

  return app;
}
