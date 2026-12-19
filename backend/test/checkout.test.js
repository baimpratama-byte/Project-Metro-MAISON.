import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import session from 'express-session';
import { createApp } from '../app.js';
import { hashPassword } from '../auth.js';

class CheckoutDatabase {
  constructor({ failPaymentInsert = false } = {}) {
    this.failPaymentInsert = failPaymentInsert;
    this.user = {
      id_user: 10,
      id_role: 4,
      nama_lengkap: 'Checkout Customer',
      username: 'checkout-customer',
      password: null,
      status_aktif: 1,
    };
    this.address = {
      id_address: '99',
      id_user: 10,
      nama_penerima: 'Penerima Maison',
      no_telepon: '+628123456789',
      alamat_lengkap: 'Jalan Dessert No. 8',
      provinsi: 'DKI Jakarta',
      kota: 'Jakarta Selatan',
      kecamatan: 'Kebayoran Baru',
      kode_pos: '12120',
      catatan: null,
      is_default: 1,
    };
    this.variant = {
      id_variant: 1,
      id_product: 1,
      nama_varian: 'Regular',
      sku: 'COF-LAT-REG',
      harga: '28000.00',
      stok: 3,
      status_varian: 'active',
    };
    this.product = { id_product: 1, nama_produk: 'Caffe Latte', status_produk: 'active' };
    this.cart = { id_cart: 5, id_user: 10 };
    this.cartItems = [{ id_cart_item: 15, id_variant: 1, jumlah: 2 }];
    this.sales = [];
    this.details = [];
    this.payments = [];
    this.nextSaleId = 1;
    this.nextDetailId = 1;
  }

  async execute(sql, params = []) {
    const query = sql.replace(/\s+/g, ' ').trim();
    if (query.includes('WHERE u.username = ?')) {
      const customerOnly = params.length > 1;
      const found = this.user.username === params[0] && (!customerOnly || this.user.id_role === params[1]);
      return [[found ? { ...this.user, nama_role: 'Pelanggan' } : undefined].filter(Boolean), []];
    }
    if (query.includes('WHERE u.id_user = ? AND u.status_aktif = 1')) {
      return [[this.user.id_user === params[0] ? { ...this.user, nama_role: 'Pelanggan' } : undefined].filter(Boolean), []];
    }
    if (query.startsWith('SELECT id_address, nama_penerima') && query.includes('WHERE id_user = ? ORDER BY')) {
      return [[{ ...this.address }], []];
    }
    if (query.startsWith('SELECT id_cart FROM keranjang WHERE id_user = ?')) {
      return [[{ id_cart: this.cart.id_cart }], []];
    }
    if (query.startsWith('SELECT ci.id_cart_item, ci.jumlah, v.id_variant, v.id_product')) {
      return [this.cartItems.map((item) => this.cartRow(item)), []];
    }
    throw new Error(`Unexpected non-transaction checkout SQL: ${query}`);
  }

  async executeConnection(sql, params = []) {
    const query = sql.replace(/\s+/g, ' ').trim();
    if (query.startsWith('SELECT id_cart FROM keranjang')) return [[{ id_cart: this.cart.id_cart }], []];
    if (query.startsWith('SELECT id_address, nama_penerima')) {
      return [[this.address.id_address === params[0] && this.address.id_user === params[1]
        ? { ...this.address } : undefined].filter(Boolean), []];
    }
    if (query.startsWith('SELECT ci.id_cart_item, ci.id_variant, ci.jumlah')) {
      return [this.cartItems.map((item) => ({
        ...item,
        harga: this.variant.harga,
        stok: this.variant.stok,
        status_varian: this.variant.status_varian,
        nama_varian: this.variant.nama_varian,
        sku: this.variant.sku,
        id_product: this.product.id_product,
        nama_produk: this.product.nama_produk,
        status_produk: this.product.status_produk,
      })), []];
    }
    if (query.startsWith('INSERT INTO transaksi')) {
      const [kode_transaksi, id_user, id_address, nama_penerima, no_telepon,
        alamat_pengiriman, catatan_pesanan, subtotal, total_harga] = params;
      const sale = {
        id_sale: this.nextSaleId++, kode_transaksi, id_user, id_address,
        nama_penerima, no_telepon, alamat_pengiriman, catatan_pesanan,
        subtotal, diskon: '0.00', total_harga,
        status_transaksi: 'pending', status_pesanan: 'pending',
        tanggal_transaksi: '2026-12-17 10:00:00',
      };
      this.sales.push(sale);
      return [{ insertId: sale.id_sale, affectedRows: 1 }, []];
    }
    if (query.startsWith('INSERT INTO detail_transaksi')) {
      const detail = {
        id_detail: this.nextDetailId++,
        id_sale: params[0],
        id_variant: params[1],
        jumlah: params[2],
        harga_satuan: params[3],
        subtotal: params[4],
      };
      this.details.push(detail);
      return [{ insertId: detail.id_detail, affectedRows: 1 }, []];
    }
    if (query.startsWith('INSERT INTO pembayaran')) {
      if (this.failPaymentInsert) throw new Error('Simulated payment insert failure');
      this.payments.push({
        id_sale: params[0],
        metode_pembayaran: params[1],
        jumlah_bayar: params[2],
        jumlah_kembalian: '0.00',
        status_pembayaran: 'pending',
      });
      return [{ insertId: this.payments.length, affectedRows: 1 }, []];
    }
    if (query.startsWith('UPDATE varian_produk v JOIN produk p')) {
      const [quantity, variantId] = params;
      if (variantId !== this.variant.id_variant || this.variant.stok < quantity) return [{ affectedRows: 0 }, []];
      this.variant.stok -= quantity;
      return [{ affectedRows: 1 }, []];
    }
    if (query.startsWith('DELETE FROM detail_keranjang WHERE id_cart = ?')) {
      const count = this.cartItems.length;
      this.cartItems = [];
      return [{ affectedRows: count }, []];
    }
    if (query.startsWith('SELECT s.id_sale, s.kode_transaksi')) {
      const sale = this.sales.find((item) => item.id_sale === Number(params[0]) && item.id_user === params[1]);
      const payment = sale && this.payments.find((item) => item.id_sale === sale.id_sale);
      return [[sale && payment ? { ...sale, ...payment } : undefined].filter(Boolean), []];
    }
    if (query.startsWith('SELECT d.id_detail, d.id_variant')) {
      return [this.details.filter((item) => item.id_sale === Number(params[0])).map((item) => ({
        ...item,
        id_product: this.product.id_product,
        nama_produk: this.product.nama_produk,
        nama_varian: this.variant.nama_varian,
        sku: this.variant.sku,
      })), []];
    }
    if (query.startsWith('SELECT id_sale, id_user, status_transaksi FROM transaksi')) {
      const sale = this.sales.find((item) =>
        item.id_sale === Number(params[0]) && (params[1] === undefined || item.id_user === params[1]));
      return [[sale ? { id_sale: sale.id_sale, id_user: sale.id_user, status_transaksi: sale.status_transaksi } : undefined].filter(Boolean), []];
    }
    if (query.startsWith('SELECT status_pembayaran FROM pembayaran')) {
      const payment = this.payments.find((item) => item.id_sale === Number(params[0]));
      return [[payment ? { status_pembayaran: payment.status_pembayaran } : undefined].filter(Boolean), []];
    }
    if (query.startsWith('SELECT id_variant, jumlah FROM detail_transaksi')) {
      return [this.details.filter((item) => item.id_sale === Number(params[0])).map((item) => ({
        id_variant: item.id_variant,
        jumlah: item.jumlah,
      })), []];
    }
    if (query.startsWith('UPDATE varian_produk SET stok = stok + ?')) {
      const [quantity, variantId, maxBeforeRestore] = params;
      if (variantId !== this.variant.id_variant || this.variant.stok > Number(maxBeforeRestore)) {
        return [{ affectedRows: 0 }, []];
      }
      this.variant.stok += quantity;
      return [{ affectedRows: 1 }, []];
    }
    if (query.startsWith("UPDATE pembayaran SET status_pembayaran = 'failed'")) {
      const payment = this.payments.find((item) => item.id_sale === Number(params[0]) && item.status_pembayaran === 'pending');
      if (payment) payment.status_pembayaran = 'failed';
      return [{ affectedRows: payment ? 1 : 0 }, []];
    }
    if (query.startsWith("UPDATE transaksi SET status_transaksi = 'cancelled'")) {
      const sale = this.sales.find((item) => item.id_sale === Number(params[0]) && item.status_transaksi === 'pending');
      if (sale) {
        sale.status_transaksi = 'cancelled';
        sale.status_pesanan = 'cancelled';
      }
      return [{ affectedRows: sale ? 1 : 0 }, []];
    }
    throw new Error(`Unexpected transaction checkout SQL: ${query}`);
  }

  cartRow(item) {
    return {
      ...item,
      id_product: this.product.id_product,
      nama_produk: this.product.nama_produk,
      gambar: null,
      id_category: 2,
      nama_kategori: 'Coffee',
      nama_varian: this.variant.nama_varian,
      sku: this.variant.sku,
      harga: this.variant.harga,
      stok: this.variant.stok,
      status_varian: this.variant.status_varian,
      status_produk: this.product.status_produk,
    };
  }

  async getConnection() {
    let snapshot;
    return {
      beginTransaction: async () => {
        snapshot = structuredClone({
          variant: this.variant,
          cartItems: this.cartItems,
          sales: this.sales,
          details: this.details,
          payments: this.payments,
          nextSaleId: this.nextSaleId,
          nextDetailId: this.nextDetailId,
        });
      },
      execute: (sql, params) => this.executeConnection(sql, params),
      commit: async () => { snapshot = undefined; },
      rollback: async () => { if (snapshot) Object.assign(this, snapshot); },
      release: () => {},
    };
  }
}

async function startServer(t, database) {
  database.user.password = await hashPassword('checkout-password-123');
  const app = createApp({
    database,
    sessionStore: new session.MemoryStore(),
    sessionSecret: 'checkout-test-secret-with-more-than-thirty-two-characters',
    authRateLimit: 50,
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  }));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'checkout-customer', password: 'checkout-password-123' }),
  });
  assert.equal(response.status, 200);
  return { baseUrl, cookie: response.headers.get('set-cookie').split(';')[0] };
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
  return { response, body: await response.json() };
}

test('checkout validates active stock and atomically creates transaction, details, payment, and reserves stock', async (t) => {
  const database = new CheckoutDatabase();
  const { baseUrl, cookie } = await startServer(t, database);

  const summary = await request(baseUrl, '/api/checkout/summary', { cookie });
  assert.equal(summary.response.status, 200);
  assert.equal(summary.body.totals.total, '56000.00');
  assert.equal(summary.body.addresses[0].id_address, '99');
  assert.equal(summary.body.dapat_checkout, true);

  const unsupportedMethod = await request(baseUrl, '/api/checkout', {
    method: 'POST', cookie,
    body: { id_address: '99', metode_pembayaran: 'virtual_account' },
  });
  assert.equal(unsupportedMethod.response.status, 400);

  const created = await request(baseUrl, '/api/checkout', {
    method: 'POST', cookie,
    body: { id_address: '99', metode_pembayaran: 'qris' },
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.body.order.status_transaksi, 'pending');
  assert.equal(created.body.order.pembayaran.status_pembayaran, 'pending');
  assert.equal(created.body.order.total_harga, '56000.00');
  assert.equal(created.body.order.items[0].harga_satuan, '28000.00');
  assert.equal(database.variant.stok, 1);
  assert.equal(database.cartItems.length, 0);

  const cancelled = await request(baseUrl, `/api/checkout/${created.body.order.id_sale}/cancel`, {
    method: 'POST', cookie,
  });
  assert.equal(cancelled.response.status, 200);
  assert.equal(database.variant.stok, 3);
  assert.equal(cancelled.body.order.pembayaran.status_pembayaran, 'failed');

  const repeatedCancel = await request(baseUrl, `/api/checkout/${created.body.order.id_sale}/cancel`, {
    method: 'POST', cookie,
  });
  assert.equal(repeatedCancel.response.status, 200);
  assert.equal(database.variant.stok, 3);
});

test('checkout errors roll back without partial transaction records or stock changes', async (t) => {
  const database = new CheckoutDatabase();
  const { baseUrl, cookie } = await startServer(t, database);
  database.variant.stok = 1;

  const insufficient = await request(baseUrl, '/api/checkout', {
    method: 'POST', cookie,
    body: { id_address: '99', metode_pembayaran: 'qris' },
  });
  assert.equal(insufficient.response.status, 409);
  assert.equal(database.sales.length, 0);
  assert.equal(database.variant.stok, 1);
  assert.equal(database.cartItems.length, 1);

  database.variant.stok = 3;
  database.failPaymentInsert = true;
  const failure = await request(baseUrl, '/api/checkout', {
    method: 'POST', cookie,
    body: { id_address: '99', metode_pembayaran: 'qris' },
  });
  assert.equal(failure.response.status, 500);
  assert.equal(database.sales.length, 0);
  assert.equal(database.details.length, 0);
  assert.equal(database.payments.length, 0);
  assert.equal(database.variant.stok, 3);
  assert.equal(database.cartItems.length, 1);
});
