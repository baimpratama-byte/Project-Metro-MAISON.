import { randomBytes } from 'node:crypto';
import express from 'express';
import { hasOnlyFields } from './validators.js';
import { readCustomerCart } from './cart.js';

const PAYMENT_METHODS = ['cash', 'qris', 'transfer', 'debit'];
const MAX_STOCK = 4_294_967_295n;
const MAX_MONEY_MINOR = 999_999_999_999n;

function positiveId(value) {
  const id = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  return typeof id === 'string' && /^[1-9]\d{0,19}$/u.test(id)
    && BigInt(id) <= 18_446_744_073_709_551_615n ? id : null;
}

function moneyToMinor(value) {
  const amount = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/u.test(amount)) {
    throw new Error('Nominal uang memiliki format database yang tidak valid');
  }
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function minorToMoney(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

function formatShippingAddress(address) {
  return [
    address.alamat_lengkap,
    `${address.kecamatan}, ${address.kota}`,
    `${address.provinsi} ${address.kode_pos}`,
  ].filter(Boolean).join('\n');
}

function checkoutCode() {
  return `M${Date.now().toString(36).toUpperCase()}${randomBytes(8).toString('hex').toUpperCase()}`;
}

async function insertSale(connection, values) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const [result] = await connection.execute(
        `INSERT INTO transaksi
           (kode_transaksi, id_user, id_address, nama_penerima, no_telepon,
            alamat_pengiriman, catatan_pesanan, subtotal, diskon, total_harga,
            status_transaksi, status_pesanan)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 'pending', 'pending')`,
        [checkoutCode(), ...values],
      );
      return result.insertId;
    } catch (err) {
      if (err.code !== 'ER_DUP_ENTRY' || attempt === 2) throw err;
    }
  }
  throw new Error('Kode transaksi gagal dibuat');
}

async function loadOrder(connection, idSale, userId) {
  const [saleRows] = await connection.execute(
    `SELECT s.id_sale, s.kode_transaksi, s.id_address,
            s.nama_penerima, s.no_telepon, s.alamat_pengiriman,
            s.catatan_pesanan, s.tanggal_transaksi, s.subtotal, s.diskon,
            s.total_harga, s.status_transaksi, s.status_pesanan,
            p.metode_pembayaran, p.jumlah_bayar, p.status_pembayaran
     FROM transaksi s
     JOIN pembayaran p ON p.id_sale = s.id_sale
     WHERE s.id_sale = ? AND s.id_user = ?`,
    [idSale, userId],
  );
  const sale = saleRows[0];
  if (!sale) throw new Error('Pesanan tersimpan tidak dapat ditemukan');

  const [details] = await connection.execute(
    `SELECT d.id_detail, d.id_variant, d.jumlah, d.harga_satuan, d.subtotal,
            v.nama_varian, v.sku, p.id_product, p.nama_produk
     FROM detail_transaksi d
     JOIN varian_produk v ON v.id_variant = d.id_variant
     JOIN produk p ON p.id_product = v.id_product
     WHERE d.id_sale = ?
     ORDER BY d.id_detail`,
    [idSale],
  );
  return {
    id_sale: String(sale.id_sale),
    id_user: String(userId),
    kode_transaksi: sale.kode_transaksi,
    tanggal_transaksi: sale.tanggal_transaksi,
    alamat_pengiriman: {
      id_address: sale.id_address === null ? null : String(sale.id_address),
      nama_penerima: sale.nama_penerima,
      no_telepon: sale.no_telepon,
      alamat_lengkap: sale.alamat_pengiriman,
    },
    catatan_pesanan: sale.catatan_pesanan,
    items: details.map((row) => ({
      id_detail: String(row.id_detail),
      id_product: row.id_product,
      id_variant: row.id_variant,
      nama_produk: row.nama_produk,
      nama_varian: row.nama_varian,
      sku: row.sku,
      jumlah: Number(row.jumlah),
      harga_satuan: row.harga_satuan,
      subtotal: row.subtotal,
    })),
    subtotal: sale.subtotal,
    diskon: sale.diskon,
    total_harga: sale.total_harga,
    status_transaksi: sale.status_transaksi,
    status_pesanan: sale.status_pesanan,
    pembayaran: {
      metode_pembayaran: sale.metode_pembayaran,
      jumlah_bayar: sale.jumlah_bayar,
      status_pembayaran: sale.status_pembayaran,
    },
  };
}

async function rollbackFailure(connection, error) {
  try {
    await connection.rollback();
  } catch (rollbackError) {
    throw new AggregateError([error, rollbackError], 'Checkout transaction and rollback failed');
  }
}

export async function cancelUnpaidSale(connection, { idSale, userId = null }) {
  const query = userId === null
    ? 'SELECT id_sale, id_user, status_transaksi FROM transaksi WHERE id_sale = ? FOR UPDATE'
    : 'SELECT id_sale, id_user, status_transaksi FROM transaksi WHERE id_sale = ? AND id_user = ? FOR UPDATE';
  const params = userId === null ? [idSale] : [idSale, userId];
  const [sales] = await connection.execute(query, params);
  const sale = sales[0];
  if (!sale) return { status: 'not_found' };
  if (sale.status_transaksi === 'cancelled') return { status: 'cancelled', alreadyCancelled: true };
  if (sale.status_transaksi !== 'pending') return { status: 'not_pending' };

  const [payments] = await connection.execute(
    'SELECT status_pembayaran FROM pembayaran WHERE id_sale = ? FOR UPDATE',
    [idSale],
  );
  if (!payments[0] || payments[0].status_pembayaran !== 'pending') return { status: 'not_pending' };
  const [details] = await connection.execute(
    'SELECT id_variant, jumlah FROM detail_transaksi WHERE id_sale = ? ORDER BY id_variant FOR UPDATE',
    [idSale],
  );
  if (details.length === 0) throw new Error('Pesanan tidak memiliki detail untuk melepas stok');

  for (const item of details) {
    const [result] = await connection.execute(
      'UPDATE varian_produk SET stok = stok + ? WHERE id_variant = ? AND stok <= ?',
      [item.jumlah, item.id_variant, String(MAX_STOCK - BigInt(item.jumlah))],
    );
    if (result.affectedRows !== 1) throw new Error(`Stok varian ${item.id_variant} tidak dapat dipulihkan`);
  }

  const [paymentUpdate] = await connection.execute(
    `UPDATE pembayaran SET status_pembayaran = 'failed'
     WHERE id_sale = ? AND status_pembayaran = 'pending'`,
    [idSale],
  );
  const [saleUpdate] = await connection.execute(
    `UPDATE transaksi SET status_transaksi = 'cancelled', status_pesanan = 'cancelled'
     WHERE id_sale = ? AND status_transaksi = 'pending'`,
    [idSale],
  );
  if (paymentUpdate.affectedRows !== 1 || saleUpdate.affectedRows !== 1) {
    throw new Error('Status pesanan berubah saat stok dilepas');
  }
  return { status: 'cancelled' };
}

export function createCheckoutRouter(database, authMiddleware) {
  const router = express.Router();
  router.use(authMiddleware.wajibLogin, authMiddleware.wajibPelanggan);

  router.get('/summary', async (req, res) => {
    const [addresses] = await database.execute(
      `SELECT id_address, nama_penerima, no_telepon, alamat_lengkap,
              provinsi, kota, kecamatan, kode_pos, catatan, is_default
       FROM alamat_pelanggan
       WHERE id_user = ?
       ORDER BY is_default DESC, updated_at DESC, id_address DESC`,
      [req.user.id_user],
    );
    const cart = await readCustomerCart(database, req.user.id_user);
    res.json({
      customer: { id_user: req.user.id_user, nama_lengkap: req.user.nama_lengkap },
      addresses: addresses.map((address) => ({ ...address, id_address: String(address.id_address) })),
      cart,
      totals: { subtotal: cart.subtotal, diskon: '0.00', total: cart.subtotal },
      metode_pembayaran: PAYMENT_METHODS,
      dapat_checkout: cart.dapat_dipesan && addresses.length > 0,
    });
  });

  router.post('/', async (req, res) => {
    if (!hasOnlyFields(req.body, ['id_address', 'metode_pembayaran', 'catatan_pesanan'])) {
      return res.status(400).json({ message: 'Request hanya boleh berisi id_address, metode_pembayaran, dan catatan_pesanan' });
    }
    const idAddress = positiveId(req.body.id_address);
    if (!idAddress) return res.status(400).json({ message: 'id_address harus berupa ID alamat positif yang valid' });
    if (!PAYMENT_METHODS.includes(req.body.metode_pembayaran)) {
      return res.status(400).json({ message: `metode_pembayaran harus salah satu dari: ${PAYMENT_METHODS.join(', ')}` });
    }
    const note = req.body.catatan_pesanan ?? '';
    if (typeof note !== 'string' || note.trim().length > 500) {
      return res.status(400).json({ message: 'catatan_pesanan maksimal 500 karakter' });
    }

    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();
      const [carts] = await connection.execute(
        'SELECT id_cart FROM keranjang WHERE id_user = ? FOR UPDATE',
        [req.user.id_user],
      );
      if (!carts[0]) {
        await connection.rollback();
        return res.status(409).json({ message: 'Keranjang kosong' });
      }
      const [addresses] = await connection.execute(
        `SELECT id_address, nama_penerima, no_telepon, alamat_lengkap,
                provinsi, kota, kecamatan, kode_pos, catatan
         FROM alamat_pelanggan WHERE id_address = ? AND id_user = ? FOR UPDATE`,
        [idAddress, req.user.id_user],
      );
      const address = addresses[0];
      if (!address) {
        await connection.rollback();
        return res.status(404).json({ message: 'Alamat pengiriman tidak ditemukan' });
      }

      const [items] = await connection.execute(
        `SELECT ci.id_cart_item, ci.id_variant, ci.jumlah,
                v.harga, v.stok, v.status_varian, v.nama_varian, v.sku,
                p.id_product, p.nama_produk, p.status_produk
         FROM detail_keranjang ci
         JOIN varian_produk v ON v.id_variant = ci.id_variant
         JOIN produk p ON p.id_product = v.id_product
         WHERE ci.id_cart = ?
         ORDER BY v.id_variant
         FOR UPDATE`,
        [carts[0].id_cart],
      );
      if (items.length === 0) {
        await connection.rollback();
        return res.status(409).json({ message: 'Keranjang kosong' });
      }

      let subtotalMinor = 0n;
      for (const item of items) {
        if (item.status_produk !== 'active' || item.status_varian !== 'active') {
          await connection.rollback();
          return res.status(409).json({ message: `Produk atau varian ${item.id_variant} tidak tersedia` });
        }
        const quantity = Number(item.jumlah);
        if (!Number.isSafeInteger(quantity) || quantity < 1) {
          throw new Error(`Kuantitas item ${item.id_cart_item} tidak valid`);
        }
        if (BigInt(item.stok) < BigInt(quantity)) {
          await connection.rollback();
          return res.status(409).json({
            message: `Stok varian ${item.id_variant} tidak mencukupi`,
            id_variant: item.id_variant,
            stok_tersedia: Number(item.stok),
          });
        }
        item.subtotal_minor = moneyToMinor(item.harga) * BigInt(quantity);
        subtotalMinor += item.subtotal_minor;
        if (subtotalMinor > MAX_MONEY_MINOR) {
          await connection.rollback();
          return res.status(409).json({ message: 'Total pesanan melebihi batas nominal yang didukung' });
        }
      }

      const subtotal = minorToMoney(subtotalMinor);
      const orderNote = [
        note.trim() || null,
        address.catatan ? `Catatan alamat: ${address.catatan}` : null,
      ].filter(Boolean).join('\n') || null;
      const idSale = await insertSale(connection, [
        req.user.id_user,
        idAddress,
        address.nama_penerima,
        address.no_telepon,
        formatShippingAddress(address),
        orderNote,
        subtotal,
        subtotal,
      ]);

      for (const item of items) {
        const [detailResult] = await connection.execute(
          `INSERT INTO detail_transaksi
             (id_sale, id_variant, jumlah, harga_satuan, subtotal)
           VALUES (?, ?, ?, ?, ?)`,
          [idSale, item.id_variant, item.jumlah, item.harga, minorToMoney(item.subtotal_minor)],
        );
        if (detailResult.affectedRows !== 1) throw new Error('Detail transaksi gagal disimpan');
      }
      const [paymentResult] = await connection.execute(
        `INSERT INTO pembayaran
           (id_sale, metode_pembayaran, jumlah_bayar, jumlah_kembalian, status_pembayaran)
         VALUES (?, ?, ?, 0.00, 'pending')`,
        [idSale, req.body.metode_pembayaran, subtotal],
      );
      if (paymentResult.affectedRows !== 1) throw new Error('Pembayaran gagal disimpan');

      for (const item of items) {
        const [result] = await connection.execute(
          `UPDATE varian_produk v
           JOIN produk p ON p.id_product = v.id_product
           SET v.stok = v.stok - ?
           WHERE v.id_variant = ? AND v.stok >= ?
             AND v.status_varian = 'active' AND p.status_produk = 'active'`,
          [item.jumlah, item.id_variant, item.jumlah],
        );
        if (result.affectedRows !== 1) throw new Error(`Stok varian ${item.id_variant} berubah saat checkout`);
      }

      const [clearResult] = await connection.execute(
        'DELETE FROM detail_keranjang WHERE id_cart = ?',
        [carts[0].id_cart],
      );
      if (clearResult.affectedRows !== items.length) throw new Error('Isi keranjang berubah saat checkout');

      const order = await loadOrder(connection, idSale, req.user.id_user);
      await connection.commit();
      res.status(201).json({ message: 'Pesanan dibuat dan menunggu pembayaran', order });
    } catch (err) {
      await rollbackFailure(connection, err);
      throw err;
    } finally {
      connection.release();
    }
  });

  router.post('/:id/cancel', async (req, res) => {
    const idSale = positiveId(req.params.id);
    if (!idSale) return res.status(400).json({ message: 'id transaksi tidak valid' });
    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();
      const result = await cancelUnpaidSale(connection, {
        idSale,
        userId: req.user.id_user,
      });
      if (result.status === 'not_found') {
        await connection.rollback();
        return res.status(404).json({ message: 'Pesanan tidak ditemukan' });
      }
      if (result.status === 'not_pending') {
        await connection.rollback();
        return res.status(409).json({ message: 'Hanya pesanan yang belum dibayar yang dapat dibatalkan' });
      }
      const order = await loadOrder(connection, idSale, req.user.id_user);
      await connection.commit();
      res.json({
        message: result.alreadyCancelled ? 'Pesanan sudah dibatalkan' : 'Pesanan dibatalkan; stok dilepas',
        order,
      });
    } catch (err) {
      await rollbackFailure(connection, err);
      throw err;
    } finally {
      connection.release();
    }
  });

  return router;
}
