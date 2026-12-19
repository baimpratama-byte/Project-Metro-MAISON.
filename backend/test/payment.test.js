import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { createPaymentRouter, createPaymentWebhookRouter } from '../payment.js';

function signature(notification, key) {
  return createHash('sha512')
    .update(`${notification.order_id}${notification.status_code}${notification.gross_amount}${key}`)
    .digest('hex');
}

function startWebhookServer(t, database) {
  const app = express();
  app.use(express.json());
  app.use('/api/payments/webhook', createPaymentWebhookRouter(database));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  }));
  return once(server, 'listening').then(() => `http://127.0.0.1:${server.address().port}`);
}

function startPaymentServer(t, database) {
  const app = express();
  app.use(express.json());
  const customerAuth = (req, res, next) => {
    req.user = { id_user: 10, nama_lengkap: 'Payment Customer' };
    next();
  };
  app.use('/api/payments', createPaymentRouter(database, {
    wajibLogin: customerAuth,
    wajibPelanggan: (req, res, next) => next(),
  }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  }));
  return once(server, 'listening').then(() => `http://127.0.0.1:${server.address().port}`);
}

async function post(baseUrl, notification) {
  const response = await fetch(`${baseUrl}/api/payments/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(notification),
  });
  return { status: response.status, body: await response.json() };
}

function webhookDatabase() {
  const state = {
    sale: {
      id_sale: 123,
      id_user: 10,
      kode_transaksi: 'MTEST123',
      total_harga: '56000.00',
      status_transaksi: 'pending',
      status_pesanan: 'pending',
      id_payment: 45,
      status_pembayaran: 'pending',
    },
    detail: { id_variant: 1, jumlah: 2 },
    stock: 3,
  };
  const database = {
    async getConnection() {
      let snapshot;
      return {
        beginTransaction: async () => { snapshot = structuredClone(state); },
        async execute(sql, params = []) {
          const query = sql.replace(/\s+/g, ' ').trim();
          if (query.startsWith('SELECT s.id_sale, s.total_harga')) {
            return [[{ ...state.sale }], []];
          }
          if (query.startsWith("UPDATE pembayaran SET status_pembayaran = 'success'")) {
            if (state.sale.status_pembayaran !== 'pending') return [{ affectedRows: 0 }, []];
            state.sale.status_pembayaran = 'success';
            return [{ affectedRows: 1 }, []];
          }
          if (query.startsWith("UPDATE transaksi SET status_transaksi = 'paid'")) {
            if (state.sale.status_transaksi !== 'pending') return [{ affectedRows: 0 }, []];
            state.sale.status_transaksi = 'paid';
            state.sale.status_pesanan = 'processing';
            return [{ affectedRows: 1 }, []];
          }
          if (query.startsWith('SELECT id_sale, id_user, status_transaksi FROM transaksi')) {
            return [[{
              id_sale: state.sale.id_sale,
              id_user: state.sale.id_user,
              status_transaksi: state.sale.status_transaksi,
            }], []];
          }
          if (query.startsWith('SELECT status_pembayaran FROM pembayaran')) {
            return [[{ status_pembayaran: state.sale.status_pembayaran }], []];
          }
          if (query.startsWith('SELECT id_variant, jumlah FROM detail_transaksi')) {
            return [[{ ...state.detail }], []];
          }
          if (query.startsWith('UPDATE varian_produk SET stok = stok + ?')) {
            state.stock += params[0];
            return [{ affectedRows: 1 }, []];
          }
          if (query.startsWith("UPDATE pembayaran SET status_pembayaran = 'failed'")) {
            if (state.sale.status_pembayaran !== 'pending') return [{ affectedRows: 0 }, []];
            state.sale.status_pembayaran = 'failed';
            return [{ affectedRows: 1 }, []];
          }
          if (query.startsWith("UPDATE transaksi SET status_transaksi = 'cancelled'")) {
            if (state.sale.status_transaksi !== 'pending') return [{ affectedRows: 0 }, []];
            state.sale.status_transaksi = 'cancelled';
            state.sale.status_pesanan = 'cancelled';
            return [{ affectedRows: 1 }, []];
          }
          throw new Error(`Unexpected webhook SQL: ${query}`);
        },
        commit: async () => { snapshot = undefined; },
        rollback: async () => { if (snapshot) Object.assign(state, snapshot); },
        release: () => {},
      };
    },
  };
  return { database, state };
}

function paymentDatabase() {
  const state = {
    sale: {
      id_sale: 123,
      id_user: 10,
      kode_transaksi: 'MTEST123',
      total_harga: '56000.00',
      status_transaksi: 'pending',
      nama_lengkap: 'Payment Customer',
    },
    payment: {
      id_payment: 45,
      id_sale: 123,
      metode_pembayaran: 'cash',
      jumlah_bayar: '56000.00',
      status_pembayaran: 'pending',
    },
  };
  return {
    state,
    database: {
      async getConnection() {
        return {
          beginTransaction: async () => {},
          async execute(sql) {
            const query = sql.replace(/\s+/g, ' ').trim();
            if (query.startsWith('SELECT s.id_sale, s.kode_transaksi')) return [[{ ...state.sale }], []];
            if (query.startsWith('SELECT id_payment, metode_pembayaran')) return [[{ ...state.payment }], []];
            if (query.startsWith('UPDATE pembayaran SET metode_pembayaran')) {
              state.payment.metode_pembayaran = 'qris';
              return [{ affectedRows: 1 }, []];
            }
            throw new Error(`Unexpected payment SQL: ${query}`);
          },
          commit: async () => {},
          rollback: async () => {},
          release: () => {},
        };
      },
      async execute(sql) {
        const query = sql.replace(/\s+/g, ' ').trim();
        if (query.startsWith('SELECT p.id_payment, p.id_sale')) {
          return [[{
            ...state.payment,
            jumlah_kembalian: '0.00',
            tanggal_pembayaran: '2026-12-19 10:00:00',
            kode_transaksi: state.sale.kode_transaksi,
            status_transaksi: state.sale.status_transaksi,
            status_pesanan: 'pending',
          }], []];
        }
        throw new Error(`Unexpected payment read SQL: ${query}`);
      },
    },
  };
}

test('payment creation returns mocked provider instructions and exposes owned status', async (t) => {
  const previousKey = process.env.MIDTRANS_SERVER_KEY;
  const previousEnvironment = process.env.MIDTRANS_ENVIRONMENT;
  const previousFetch = globalThis.fetch;
  process.env.MIDTRANS_SERVER_KEY = 'test-midtrans-server-key';
  process.env.MIDTRANS_ENVIRONMENT = 'sandbox';
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith('https://app.sandbox.midtrans.com/')) {
      assert.equal(options.method, 'POST');
      return new Response(JSON.stringify({ token: 'snap-token', redirect_url: 'https://pay.example/snap' }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      });
    }
    return previousFetch(url, options);
  };
  t.after(() => {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.MIDTRANS_SERVER_KEY;
    else process.env.MIDTRANS_SERVER_KEY = previousKey;
    if (previousEnvironment === undefined) delete process.env.MIDTRANS_ENVIRONMENT;
    else process.env.MIDTRANS_ENVIRONMENT = previousEnvironment;
  });

  const { database, state } = paymentDatabase();
  const baseUrl = await startPaymentServer(t, database);
  const createdResponse = await fetch(`${baseUrl}/api/payments`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id_sale: 123, metode_pembayaran: 'qris' }),
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.equal(created.payment_action.token, 'snap-token');
  assert.equal(created.payment.metode_pembayaran, 'qris');
  assert.equal(state.payment.metode_pembayaran, 'qris');

  const statusResponse = await fetch(`${baseUrl}/api/payments/45`);
  assert.equal(statusResponse.status, 200);
  assert.equal((await statusResponse.json()).metode_pembayaran, 'qris');
});

test('Midtrans webhook validates signature, updates allowed statuses, and is state-idempotent', async (t) => {
  const previousKey = process.env.MIDTRANS_SERVER_KEY;
  process.env.MIDTRANS_SERVER_KEY = 'test-midtrans-server-key';
  t.after(() => {
    if (previousKey === undefined) delete process.env.MIDTRANS_SERVER_KEY;
    else process.env.MIDTRANS_SERVER_KEY = previousKey;
  });
  const { database, state } = webhookDatabase();
  const baseUrl = await startWebhookServer(t, database);
  const key = process.env.MIDTRANS_SERVER_KEY;

  const success = {
    order_id: 'MTEST123',
    status_code: '200',
    gross_amount: '56000.00',
    transaction_id: 'midtrans-success-1',
    transaction_status: 'settlement',
  };
  const signedSuccess = { ...success, signature_key: signature(success, key) };
  assert.equal((await post(baseUrl, signedSuccess)).status, 200);
  assert.equal(state.sale.status_pembayaran, 'success');
  assert.equal(state.sale.status_transaksi, 'paid');

  assert.equal((await post(baseUrl, signedSuccess)).status, 200);
  assert.equal(state.sale.status_pembayaran, 'success');
  assert.equal(state.stock, 3);

  assert.equal((await post(baseUrl, { ...signedSuccess, signature_key: 'bad-signature' })).status, 401);
  const mismatch = { ...success, gross_amount: '1.00', transaction_id: 'mismatch' };
  assert.equal((await post(baseUrl, { ...mismatch, signature_key: signature(mismatch, key) })).status, 409);

  state.sale.status_pembayaran = 'pending';
  state.sale.status_transaksi = 'pending';
  state.sale.status_pesanan = 'pending';
  const failed = {
    order_id: 'MTEST123',
    status_code: '202',
    gross_amount: '56000.00',
    transaction_id: 'midtrans-failed-1',
    transaction_status: 'expire',
  };
  assert.equal((await post(baseUrl, { ...failed, signature_key: signature(failed, key) })).status, 200);
  assert.equal(state.sale.status_pembayaran, 'failed');
  assert.equal(state.sale.status_transaksi, 'cancelled');
  assert.equal(state.stock, 5);
  assert.equal((await post(baseUrl, { ...failed, signature_key: signature(failed, key) })).status, 200);
  assert.equal(state.stock, 5);
});
