import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './db.js';

const scryptAsync = promisify(scrypt);
const authGenerations = new Map();

export function authGeneration(idUser) {
  return authGenerations.get(String(idUser)) ?? 0;
}

export function invalidateUserSessions(idUser) {
  const key = String(idUser);
  authGenerations.set(key, authGeneration(key) + 1);
}

// Hasil disimpan di kolom pengguna.password dengan format "salt:hash"
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scryptAsync(password, salt, 64);
  return `${salt}:${hash.toString('hex')}`;
}

export async function cekPassword(password, tersimpan) {
  const [salt, hash] = tersimpan.split(':');
  if (!salt || !hash) return false;
  const asli = Buffer.from(hash, 'hex');
  const input = await scryptAsync(password, salt, 64);
  return asli.length === input.length && timingSafeEqual(asli, input);
}

// Validasi data lalu simpan user baru. Mengembalikan { status, message }
export async function daftarUser({ nama_lengkap, username, password, id_role }, database = db) {
  const teks = (nilai, maks) =>
    typeof nilai === 'string' && nilai.trim().length > 0 && nilai.trim().length <= maks;

  if (!teks(nama_lengkap, 100) || !teks(username, 50)) {
    return { status: 400, message: 'nama_lengkap (maks 100) dan username (maks 50) wajib diisi' };
  }
  if (typeof password !== 'string' || password.length < 8) {
    return { status: 400, message: 'Password minimal 8 karakter' };
  }
  if (![1, 2, 3, 4].includes(id_role)) {
    return { status: 400, message: 'id_role harus 1 (Admin), 2 (Kasir), 3 (Owner), atau 4 (Pelanggan)' };
  }

  try {
    await database.execute(
      'INSERT INTO pengguna (id_role, nama_lengkap, username, password) VALUES (?, ?, ?, ?)',
      [id_role, nama_lengkap.trim(), username.trim(), await hashPassword(password)],
    );
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return { status: 409, message: 'Username sudah dipakai' };
    }
    throw err;
  }
  return { status: 201, message: 'Register berhasil' };
}

export function createAuthMiddleware(database = db) {
  async function wajibLogin(req, res, next) {
    if (!req.session?.id_user) {
      return res.status(401).json({ message: 'Silakan login dulu' });
    }
    if (req.session.auth_generation !== authGeneration(req.session.id_user)) {
      return res.status(401).json({ message: 'Session tidak lagi berlaku. Silakan login kembali' });
    }

    const [rows] = await database.execute(
      `SELECT u.id_user, u.nama_lengkap, u.username, u.id_role, r.nama_role
       FROM pengguna u JOIN peran r ON r.id_role = u.id_role
       WHERE u.id_user = ? AND u.status_aktif = 1`,
      [req.session.id_user],
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Akun tidak aktif atau tidak ditemukan' });
    }
    req.user = rows[0];
    next();
  }

  function wajibRole(idRole) {
    return function validasiRole(req, res, next) {
      if (Number(req.user.id_role) !== idRole) {
        return res.status(403).json({ message: 'Anda tidak memiliki izin untuk mengakses resource ini' });
      }
      next();
    };
  }

  return {
    wajibLogin,
    wajibAdmin: wajibRole(1),
    wajibKasir: wajibRole(2),
    wajibOwner: wajibRole(3),
    wajibPelanggan: wajibRole(4),
    wajibRole,
  };
}

const defaultMiddleware = createAuthMiddleware();
export const wajibLogin = defaultMiddleware.wajibLogin;
export const wajibAdmin = defaultMiddleware.wajibAdmin;
export const wajibKasir = defaultMiddleware.wajibKasir;
export const wajibOwner = defaultMiddleware.wajibOwner;
export const wajibPelanggan = defaultMiddleware.wajibPelanggan;
export const wajibRole = defaultMiddleware.wajibRole;
