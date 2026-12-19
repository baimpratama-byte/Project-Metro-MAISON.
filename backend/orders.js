import express from 'express';
import { hasOnlyFields } from './validators.js';

const ORDER_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'success', 'failed'];

function positiveInteger(value, defaultValue) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^[1-9]\d*$/u.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function positiveId(value) {
  const id = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  return typeof id === 'string' && /^[1-9]\d{0,19}$/u.test(id) ? id : null;
}

function formatItem(row) {
  return {
    id_detail: String(row.id_detail),
    id_product: row.id_product,
    id_variant: row.id_variant,
    nama_produk: row.nama_produk,
    nama_varian: row.nama_varian,
    sku: row.sku,
    jumlah: Number(row.jumlah),
    harga_satuan: row.harga_satuan,
    subtotal: row.subtotal,
  };
}

async function loadItems(database, saleIds) {
  if (saleIds.length === 0) return new Map();
  const placeholders = saleIds.map(() => '?').join(', ');
  const [rows] = await database.execute(
    `SELECT d.id_detail, d.id_sale, d.id_variant, d.jumlah,
            d.harga_satuan, d.subtotal, v.nama_varian, v.sku,
            p.id_product, p.nama_produk
     FROM detail_transaksi d
     JOIN varian_produk v ON v.id_variant = d.id_variant
     JOIN produk p ON p.id_product = v.id_product
     WHERE d.id_sale IN (${placeholders})
     ORDER BY d.id_sale, d.id_detail`,
    saleIds,
  );
  const result = new Map(saleIds.map((id) => [String(id), []]));
  for (const row of rows) result.get(String(row.id_sale)).push(formatItem(row));
  return result;
}

export function createOrderRouter(database, authMiddleware) {
  const router = express.Router();
  router.use(authMiddleware.wajibLogin, authMiddleware.wajibPelanggan);

  router.get('/orders', async (req, res) => {
    if (!hasOnlyFields(req.query, ['page', 'limit', 'status', 'payment_status', 'date_from', 'date_to'])) {
      return res.status(400).json({ message: 'Filter query tidak didukung' });
    }
    const page = positiveInteger(req.query.page, 1);
    const limit = positiveInteger(req.query.limit, 10);
    if (page === null || page > 10_000) {
      return res.status(400).json({ message: 'page harus bilangan bulat positif, maksimal 10000' });
    }
    if (limit === null || limit > 50) {
      return res.status(400).json({ message: 'limit harus bilangan bulat positif, maksimal 50' });
    }
    if (req.query.status !== undefined && !ORDER_STATUSES.includes(req.query.status)) {
      return res.status(400).json({ message: `status harus salah satu dari: ${ORDER_STATUSES.join(', ')}` });
    }
    if (req.query.payment_status !== undefined && !PAYMENT_STATUSES.includes(req.query.payment_status)) {
      return res.status(400).json({ message: `payment_status harus salah satu dari: ${PAYMENT_STATUSES.join(', ')}` });
    }
    if (req.query.date_from !== undefined && !validDate(req.query.date_from)) {
      return res.status(400).json({ message: 'date_from harus format YYYY-MM-DD' });
    }
    if (req.query.date_to !== undefined && !validDate(req.query.date_to)) {
      return res.status(400).json({ message: 'date_to harus format YYYY-MM-DD' });
    }
    if (req.query.date_from && req.query.date_to && req.query.date_from > req.query.date_to) {
      return res.status(400).json({ message: 'date_from tidak boleh melebihi date_to' });
    }

    const conditions = ['s.id_user = ?'];
    const params = [req.user.id_user];
    if (req.query.status) {
      conditions.push('s.status_pesanan = ?');
      params.push(req.query.status);
    }
    if (req.query.payment_status) {
      conditions.push('p.status_pembayaran = ?');
      params.push(req.query.payment_status);
    }
    if (req.query.date_from) {
      conditions.push('DATE(s.tanggal_transaksi) >= ?');
      params.push(req.query.date_from);
    }
    if (req.query.date_to) {
      conditions.push('DATE(s.tanggal_transaksi) <= ?');
      params.push(req.query.date_to);
    }
    const where = conditions.join(' AND ');
    const [counts] = await database.execute(
      `SELECT COUNT(*) AS total FROM transaksi s
       JOIN pembayaran p ON p.id_sale = s.id_sale WHERE ${where}`,
      params,
    );
    const total = Number(counts[0]?.total ?? 0);
    const [rows] = await database.execute(
      `SELECT s.id_sale, s.kode_transaksi, s.tanggal_transaksi,
              s.subtotal, s.diskon, s.total_harga,
              s.status_transaksi, s.status_pesanan,
              p.id_payment, p.metode_pembayaran, p.jumlah_bayar,
              p.status_pembayaran, p.tanggal_pembayaran
       FROM transaksi s JOIN pembayaran p ON p.id_sale = s.id_sale
       WHERE ${where}
       ORDER BY s.tanggal_transaksi DESC, s.id_sale DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit],
    );
    const itemsBySale = await loadItems(database, rows.map((row) => row.id_sale));

    res.json({
      data: rows.map((row) => ({
        id_sale: String(row.id_sale),
        kode_transaksi: row.kode_transaksi,
        tanggal_transaksi: row.tanggal_transaksi,
        status_transaksi: row.status_transaksi,
        status_pesanan: row.status_pesanan,
        subtotal: row.subtotal,
        diskon: row.diskon,
        total_harga: row.total_harga,
        items: itemsBySale.get(String(row.id_sale)) ?? [],
        pembayaran: {
          id_payment: String(row.id_payment),
          metode_pembayaran: row.metode_pembayaran,
          jumlah_bayar: row.jumlah_bayar,
          status_pembayaran: row.status_pembayaran,
          tanggal_pembayaran: row.tanggal_pembayaran,
        },
      })),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit),
        has_next: page * limit < total,
        has_previous: page > 1,
      },
    });
  });

  router.get('/orders/:id', async (req, res) => {
    const idSale = positiveId(req.params.id);
    if (!idSale) return res.status(400).json({ message: 'id pesanan tidak valid' });
    const [rows] = await database.execute(
      `SELECT s.id_sale, s.kode_transaksi, s.tanggal_transaksi,
              s.id_user, s.id_address, s.nama_penerima, s.no_telepon,
              s.alamat_pengiriman, s.catatan_pesanan,
              s.subtotal, s.diskon, s.total_harga,
              s.status_transaksi, s.status_pesanan,
              u.nama_lengkap, p.id_payment, p.metode_pembayaran,
              p.jumlah_bayar, p.jumlah_kembalian, p.status_pembayaran,
              p.tanggal_pembayaran
       FROM transaksi s JOIN pengguna u ON u.id_user = s.id_user
       JOIN pembayaran p ON p.id_sale = s.id_sale
       WHERE s.id_sale = ? AND s.id_user = ?`,
      [idSale, req.user.id_user],
    );
    const sale = rows[0];
    if (!sale) return res.status(404).json({ message: 'Pesanan tidak ditemukan' });
    const itemsBySale = await loadItems(database, [sale.id_sale]);
    res.json({
      id_sale: String(sale.id_sale),
      kode_transaksi: sale.kode_transaksi,
      tanggal_transaksi: sale.tanggal_transaksi,
      status_transaksi: sale.status_transaksi,
      status_pesanan: sale.status_pesanan,
      pelanggan: { id_user: String(sale.id_user), nama_lengkap: sale.nama_lengkap },
      alamat_pengiriman: {
        id_address: sale.id_address === null ? null : String(sale.id_address),
        nama_penerima: sale.nama_penerima,
        no_telepon: sale.no_telepon,
        alamat_lengkap: sale.alamat_pengiriman,
      },
      catatan_pesanan: sale.catatan_pesanan,
      items: itemsBySale.get(String(sale.id_sale)) ?? [],
      subtotal: sale.subtotal,
      diskon: sale.diskon,
      total_harga: sale.total_harga,
      pembayaran: {
        id_payment: String(sale.id_payment),
        metode_pembayaran: sale.metode_pembayaran,
        jumlah_bayar: sale.jumlah_bayar,
        jumlah_kembalian: sale.jumlah_kembalian,
        status_pembayaran: sale.status_pembayaran,
        tanggal_pembayaran: sale.tanggal_pembayaran,
      },
    });
  });

  return router;
}
