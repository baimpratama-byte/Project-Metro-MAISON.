import express from 'express';
import { hasOnlyFields, isRecord } from './validators.js';

const ADDRESS_FIELDS = [
  'nama_penerima', 'no_telepon', 'alamat_lengkap', 'provinsi',
  'kota', 'kecamatan', 'kode_pos', 'catatan', 'is_default',
];

function validText(value, maxLength) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength;
}

function mapAddress(address) {
  return { ...address, id_address: String(address.id_address) };
}

function validateAddress(body) {
  if (!isRecord(body) || !hasOnlyFields(body, ADDRESS_FIELDS)) {
    return 'Request alamat berisi field yang tidak didukung';
  }
  if (!validText(body.nama_penerima, 100)) return 'nama_penerima wajib berisi 1-100 karakter';
  if (!validText(body.no_telepon, 20)) return 'no_telepon wajib berisi 1-20 karakter';
  if (!validText(body.alamat_lengkap, 65535)) return 'alamat_lengkap wajib diisi';
  if (!validText(body.provinsi, 100)) return 'provinsi wajib berisi 1-100 karakter';
  if (!validText(body.kota, 100)) return 'kota wajib berisi 1-100 karakter';
  if (!validText(body.kecamatan, 100)) return 'kecamatan wajib berisi 1-100 karakter';
  if (!validText(body.kode_pos, 10)) return 'kode_pos wajib berisi 1-10 karakter';
  if (body.catatan !== undefined && body.catatan !== null
      && (typeof body.catatan !== 'string' || body.catatan.length > 65535)) {
    return 'catatan tidak valid';
  }
  if (body.is_default !== undefined
      && ![true, false, 0, 1].includes(body.is_default)) {
    return 'is_default harus boolean';
  }
  return null;
}

export function createAddressRouter(database, authMiddleware) {
  const router = express.Router();
  router.use(authMiddleware.wajibLogin, authMiddleware.wajibPelanggan);

  router.get('/', async (req, res) => {
    const [rows] = await database.execute(
      `SELECT id_address, nama_penerima, no_telepon, alamat_lengkap,
              provinsi, kota, kecamatan, kode_pos, catatan, is_default,
              created_at, updated_at
       FROM alamat_pelanggan
       WHERE id_user = ?
       ORDER BY is_default DESC, updated_at DESC, id_address DESC`,
      [req.user.id_user],
    );
    res.json({ data: rows.map(mapAddress) });
  });

  router.post('/', async (req, res) => {
    const validationError = validateAddress(req.body);
    if (validationError) return res.status(400).json({ message: validationError });

    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();
      const [users] = await connection.execute(
        'SELECT id_user FROM pengguna WHERE id_user = ? AND id_role = 4 FOR UPDATE',
        [req.user.id_user],
      );
      if (!users[0]) {
        await connection.rollback();
        return res.status(401).json({ message: 'Akun pelanggan tidak lagi tersedia' });
      }
      const [existing] = await connection.execute(
        'SELECT id_address FROM alamat_pelanggan WHERE id_user = ? FOR UPDATE',
        [req.user.id_user],
      );
      const isDefault = existing.length === 0
        || body.is_default === true
        || body.is_default === 1;
      if (isDefault) {
        await connection.execute(
          'UPDATE alamat_pelanggan SET is_default = 0 WHERE id_user = ?',
          [req.user.id_user],
        );
      }

      const [inserted] = await connection.execute(
        `INSERT INTO alamat_pelanggan
           (id_user, nama_penerima, no_telepon, alamat_lengkap, provinsi,
            kota, kecamatan, kode_pos, catatan, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user.id_user,
          req.body.nama_penerima.trim(),
          req.body.no_telepon.trim(),
          req.body.alamat_lengkap.trim(),
          req.body.provinsi.trim(),
          req.body.kota.trim(),
          req.body.kecamatan.trim(),
          req.body.kode_pos.trim(),
          req.body.catatan?.trim() || null,
          isDefault ? 1 : 0,
        ],
      );
      const [rows] = await connection.execute(
        `SELECT id_address, nama_penerima, no_telepon, alamat_lengkap,
                provinsi, kota, kecamatan, kode_pos, catatan, is_default,
                created_at, updated_at
         FROM alamat_pelanggan
         WHERE id_address = ? AND id_user = ?`,
        [inserted.insertId, req.user.id_user],
      );
      if (!rows[0]) throw new Error('Alamat yang baru disimpan tidak dapat ditemukan');
      await connection.commit();
      res.status(201).json({ message: 'Alamat berhasil disimpan', address: mapAddress(rows[0]) });
    } catch (error) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        throw new AggregateError([error, rollbackError], 'Address transaction and rollback failed');
      }
      throw error;
    } finally {
      connection.release();
    }
  });

  return router;
}
