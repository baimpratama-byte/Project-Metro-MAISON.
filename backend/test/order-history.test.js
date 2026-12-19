import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { createOrderRouter } from '../orders.js';

function requestContext(req, res, next) {
  const idUser = Number(req.headers['x-test-user'] || 10);
  const role = Number(req.headers['x-test-role'] || 4);
  if (role !== 4) return res.status(403).json({ message: 'Akses pelanggan diperlukan' });
  req.user = { id_user: idUser, nama_lengkap: 'Customer Test', role };
  next();
}

function startServer(t, database) {
  const app = express();
  app.use(express.json());
  app.use('/api/customer', createOrderRouter(database, {
    wajibLogin: requestContext,
    wajibPelanggan: (req, res, next) => next(),
  }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  }));
  return once(server, 'listening').then(() => `http://127.0.0.1:${server.address().port}`);
}

async function get(baseUrl, route, userId = 10, role = 4) {
  const response = await fetch(`${baseUrl}${route}`, {
    headers: {
      'x-test-user': String(userId),
      'x-test-role': String(role),
    },
  });
  return { status: response.status, body: await response.json() };
}

function orderDatabase() {
  const sales = [
    {
      id_sale: 101,
      id_user: 10,
      kode_transaksi: 'M-OWNED-101',
      tanggal_transaksi: '2026-12-15 10:00:00',
      subtotal: '56000.00',
      diskon: '0.00',
      total_harga: '56000.00',
      status_transaksi: 'pending',
      status_pesanan: 'pending',
      id_address: 99,
      nama_penerima: 'Penerima Maison',
      no_telepon: '+628123456789',
      alamat_pengiriman: 'Jalan Dessert No. 8',
      catatan_pesanan: null,
      nama_lengkap: 'Customer Test',
      id_payment: 501,
      metode_pembayaran: 'qris',
      jumlah_bayar: '56000.00',
      jumlah_kembalian: '0.00',
      status_pembayaran: 'pending',
      tanggal_pembayaran: '2026-12-15 10:00:00',
    },
    {
      id_sale: 202,
      id_user: 20,
      kode_transaksi: 'M-OTHER-202',
      tanggal_transaksi: '2026-12-14 10:00:00',
      subtotal: '28000.00',
      diskon: '0.00',
      total_harga: '28000.00',
      status_transaksi: 'paid',
      status_pesanan: 'processing',
      id_address: 199,
      nama_penerima: 'Customer Other',
      no_telepon: '+628111111111',
      alamat_pengiriman: 'Jalan Pelanggan lain',
      catatan_pesanan: null,
      nama_lengkap: 'Customer Other',
      id_payment: 502,
      metode_pembayaran: 'qris',
      jumlah_bayar: '28000.00',
      jumlah_kembalian: '0.00',
      status_pembayaran: 'success',
      tanggal_pembayaran: '2026-12-14 10:05:00',
    },
  ];
  const details = [
    {
      id_detail: 1001,
      id_sale: 101,
      id_variant: 1,
      id_product: 1,
      jumlah: 2,
      harga_satuan: '28000.00',
      subtotal: '56000.00',
      nama_produk: 'Caffe Latte',
      nama_varian: 'Regular',
      sku: 'COF-LAT-REG',
    },
  ];
  return {
    async execute(sql, params = []) {
      const query = sql.replace(/\s+/g, ' ').trim();
      if (query.startsWith('SELECT COUNT(*) AS total')) {
        const userId = params[0];
        return [[{ total: sales.filter((sale) => sale.id_user === userId).length }], []];
      }
      if (query.startsWith('SELECT s.id_sale, s.kode_transaksi, s.tanggal_transaksi,') &&
          query.includes('JOIN pengguna u')) {
        const saleId = Number(params[0]);
        const userId = params[1];
        const sale = sales.find((item) => item.id_sale === saleId && item.id_user === userId);
        return [[sale ? { ...sale } : undefined].filter(Boolean), []];
      }
      if (query.startsWith('SELECT s.id_sale, s.kode_transaksi, s.tanggal_transaksi')) {
        const userId = params[0];
        return [sales.filter((sale) => sale.id_user === userId).map((sale) => ({ ...sale })).sort(
          (a, b) => b.tanggal_transaksi.localeCompare(a.tanggal_transaksi),
        ), []];
      }
      if (query.startsWith('SELECT d.id_detail, d.id_sale, d.id_variant')) {
        const saleIds = params;
        return [details.filter((detail) => saleIds.map(String).includes(String(detail.id_sale))).map(
          (detail) => ({ ...detail }),
        ), []];
      }
      throw new Error(`Unexpected order SQL: ${query}`);
    },
  };
}

test('customer order history and detail are owned and respect status/pagination', async (t) => {
  const baseUrl = await startServer(t, orderDatabase());

  const history = await get(baseUrl, '/api/customer/orders?page=1&limit=10&status=pending');
  assert.equal(history.status, 200);
  assert.equal(history.body.data.length, 1);
  assert.equal(history.body.data[0].kode_transaksi, 'M-OWNED-101');
  assert.equal(history.body.data[0].items[0].nama_produk, 'Caffe Latte');
  assert.equal(history.body.pagination.total, 1);

  const detail = await get(baseUrl, '/api/customer/orders/101');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.status_pesanan, 'pending');
  assert.equal(detail.body.items[0].harga_satuan, '28000.00');
  assert.equal(detail.body.total_harga, '56000.00');

  const crossAccount = await get(baseUrl, '/api/customer/orders/202');
  assert.equal(crossAccount.status, 404);

  const crossAccountHistory = await get(baseUrl, '/api/customer/orders');
  assert.equal(crossAccountHistory.body.data.some((sale) => sale.id_sale === '202'), false);

  const invalidStatus = await get(baseUrl, '/api/customer/orders?status=unknown');
  assert.equal(invalidStatus.status, 400);

  const staff = await get(baseUrl, '/api/customer/orders', 10, 1);
  assert.equal(staff.status, 403);
});
