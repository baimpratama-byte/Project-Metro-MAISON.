import { createHash, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { hasOnlyFields } from './validators.js';
import { cancelUnpaidSale } from './checkout.js';

const PAYMENT_METHODS = ['cash', 'qris', 'transfer', 'debit'];

function minorAmount(value) {
  const text = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/u.test(text)) throw new Error('Nominal pembayaran tidak valid');
  const [whole, fraction = ''] = text.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function positiveId(value) {
  const id = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  return typeof id === 'string' && /^[1-9]\d{0,19}$/u.test(id) ? id : null;
}

function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

function midtransSignature({ order_id, status_code, gross_amount, serverKey }) {
  return createHash('sha512')
    .update(`${order_id}${status_code}${gross_amount}${serverKey}`)
    .digest('hex');
}

async function createMidtransSnap({ sale, paymentMethod, customer }) {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    return {
      status: 503,
      body: { message: 'Midtrans belum dikonfigurasi. Set MIDTRANS_SERVER_KEY.' },
    };
  }
  const enabledPayments = {
    qris: ['qris'],
    transfer: ['bank_transfer'],
  }[paymentMethod];
  if (!enabledPayments) {
    return { status: 400, body: { message: 'Metode ini tidak didukung oleh instruksi Midtrans' } };
  }

  const isProduction = process.env.MIDTRANS_ENVIRONMENT === 'production';
  const endpoint = isProduction
    ? 'https://app.midtrans.com/snap/v1/transactions'
    : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      authorization: `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`,
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: sale.kode_transaksi,
        gross_amount: Number(minorAmount(sale.total_harga)) / 100,
      },
      customer_details: { first_name: customer.nama_lengkap },
      enabled_payments: enabledPayments,
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      status: 502,
      body: { message: 'Provider pembayaran menolak permintaan transaksi', provider_error: body },
    };
  }
  if (!body.token || !body.redirect_url) {
    return { status: 502, body: { message: 'Respons provider tidak berisi instruksi pembayaran' } };
  }
  return { status: 201, body };
}

export function createPaymentRouter(database, authMiddleware) {
  const router = express.Router();

  router.post('/', authMiddleware.wajibLogin, authMiddleware.wajibPelanggan, async (req, res) => {
    if (!hasOnlyFields(req.body, ['id_sale', 'metode_pembayaran'])) {
      return res.status(400).json({ message: 'Request hanya boleh berisi id_sale dan metode_pembayaran' });
    }
    const idSale = positiveId(req.body.id_sale);
    if (!idSale) return res.status(400).json({ message: 'id_sale tidak valid' });
    if (!PAYMENT_METHODS.includes(req.body.metode_pembayaran)) {
      return res.status(400).json({ message: `metode_pembayaran tidak didukung: ${PAYMENT_METHODS.join(', ')}` });
    }

    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();
      const [sales] = await connection.execute(
        `SELECT s.id_sale, s.kode_transaksi, s.total_harga, s.status_transaksi, u.nama_lengkap
         FROM transaksi s JOIN pengguna u ON u.id_user = s.id_user
         WHERE s.id_sale = ? AND s.id_user = ? FOR UPDATE`,
        [idSale, req.user.id_user],
      );
      const sale = sales[0];
      if (!sale) {
        await connection.rollback();
        return res.status(404).json({ message: 'Pesanan tidak ditemukan' });
      }
      if (sale.status_transaksi !== 'pending') {
        await connection.rollback();
        return res.status(409).json({ message: 'Pesanan tidak dalam status menunggu pembayaran' });
      }
      const [payments] = await connection.execute(
        'SELECT id_payment, metode_pembayaran, status_pembayaran, jumlah_bayar FROM pembayaran WHERE id_sale = ? FOR UPDATE',
        [idSale],
      );
      const payment = payments[0];
      if (!payment || payment.status_pembayaran !== 'pending') {
        await connection.rollback();
        return res.status(409).json({ message: 'Pembayaran tidak dalam status pending' });
      }
      if (minorAmount(payment.jumlah_bayar) !== minorAmount(sale.total_harga)) {
        await connection.rollback();
        return res.status(409).json({ message: 'Nominal pembayaran tidak sama dengan total pesanan' });
      }

      const provider = await createMidtransSnap({
        sale,
        paymentMethod: req.body.metode_pembayaran,
        customer: sale,
      });
      if (provider.status !== 201) {
        await connection.rollback();
        return res.status(provider.status).json(provider.body);
      }
      const [update] = await connection.execute(
        'UPDATE pembayaran SET metode_pembayaran = ? WHERE id_payment = ? AND status_pembayaran = ?',
        [req.body.metode_pembayaran, payment.id_payment, 'pending'],
      );
      if (update.affectedRows !== 1) throw new Error('Metode pembayaran tidak dapat diperbarui');
      await connection.commit();
      res.status(201).json({
        message: 'Instruksi pembayaran dibuat',
        payment: {
          id_payment: String(payment.id_payment),
          id_sale: String(idSale),
          metode_pembayaran: req.body.metode_pembayaran,
          jumlah_bayar: sale.total_harga,
          status_pembayaran: 'pending',
        },
        payment_action: {
          token: provider.body.token,
          redirect_url: provider.body.redirect_url,
        },
      });
    } catch (err) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        throw new AggregateError([err, rollbackError], 'Payment transaction and rollback failed');
      }
      throw err;
    } finally {
      connection.release();
    }
  });

  router.get('/:id', authMiddleware.wajibLogin, authMiddleware.wajibPelanggan, async (req, res) => {
    const idPayment = positiveId(req.params.id);
    if (!idPayment) return res.status(400).json({ message: 'id pembayaran tidak valid' });
    const [rows] = await database.execute(
      `SELECT p.id_payment, p.id_sale, p.metode_pembayaran, p.jumlah_bayar,
              p.jumlah_kembalian, p.status_pembayaran, p.tanggal_pembayaran,
              s.kode_transaksi, s.status_transaksi, s.status_pesanan
       FROM pembayaran p JOIN transaksi s ON s.id_sale = p.id_sale
       WHERE p.id_payment = ? AND s.id_user = ?`,
      [idPayment, req.user.id_user],
    );
    if (!rows[0]) return res.status(404).json({ message: 'Pembayaran tidak ditemukan' });
    res.json(rows[0]);
  });

  return router;
}

export function createPaymentWebhookRouter(database) {
  const router = express.Router();

  router.post('/', async (req, res) => {
    const notification = req.body;
    if (!notification || typeof notification !== 'object' || Array.isArray(notification)) {
      return res.status(400).json({ message: 'Notifikasi tidak valid' });
    }
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) return res.status(503).json({ message: 'Webhook Midtrans belum dikonfigurasi' });
    if (typeof notification.order_id !== 'string'
        || typeof notification.status_code !== 'string'
        || typeof notification.gross_amount !== 'string'
        || typeof notification.signature_key !== 'string') {
      return res.status(400).json({ message: 'Field signature webhook tidak lengkap' });
    }
    const signature = midtransSignature({
      order_id: notification.order_id,
      status_code: notification.status_code,
      gross_amount: notification.gross_amount,
      serverKey,
    });
    if (!safeEqual(signature, notification.signature_key)) {
      return res.status(401).json({ message: 'Signature webhook tidak valid' });
    }
    if (typeof notification.transaction_id !== 'string' || !notification.transaction_id) {
      return res.status(400).json({ message: 'transaction_id wajib disertakan' });
    }
    let grossAmount;
    try {
      grossAmount = minorAmount(notification.gross_amount);
    } catch {
      return res.status(400).json({ message: 'Nominal webhook tidak valid' });
    }

    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();
      const [sales] = await connection.execute(
        `SELECT s.id_sale, s.total_harga, s.status_transaksi,
                p.id_payment, p.status_pembayaran
         FROM transaksi s JOIN pembayaran p ON p.id_sale = s.id_sale
         WHERE s.kode_transaksi = ? FOR UPDATE`,
        [notification.order_id],
      );
      const sale = sales[0];
      if (!sale) {
        await connection.rollback();
        return res.status(404).json({ message: 'Transaksi Midtrans tidak ditemukan' });
      }
      if (minorAmount(sale.total_harga) !== grossAmount) {
        await connection.rollback();
        return res.status(409).json({ message: 'Nominal webhook tidak cocok dengan pesanan' });
      }

      const status = notification.transaction_status;
      if ((status === 'capture' && (!notification.fraud_status || notification.fraud_status === 'accept'))
          || status === 'settlement') {
        if (sale.status_pembayaran === 'pending' && sale.status_transaksi === 'pending') {
          const [paymentUpdate] = await connection.execute(
            `UPDATE pembayaran SET status_pembayaran = 'success'
             WHERE id_payment = ? AND status_pembayaran = 'pending'`,
            [sale.id_payment],
          );
          const [saleUpdate] = await connection.execute(
            `UPDATE transaksi SET status_transaksi = 'paid', status_pesanan = 'processing'
             WHERE id_sale = ? AND status_transaksi = 'pending'`,
            [sale.id_sale],
          );
          if (paymentUpdate.affectedRows !== 1 || saleUpdate.affectedRows !== 1) {
            throw new Error('Status pembayaran berubah saat webhook diproses');
          }
        }
      } else if (['deny', 'failure', 'expire', 'cancel'].includes(status)) {
        if (sale.status_pembayaran === 'pending') {
          await cancelUnpaidSale(connection, {
            idSale: sale.id_sale,
          });
        }
      } else if (status === 'refund' || status === 'partial_refund') {
        await connection.rollback();
        return res.status(422).json({
          message: 'Skema maison tidak memiliki status pembayaran untuk refund',
        });
      }

      await connection.commit();
      res.status(200).json({ message: 'Notifikasi diproses' });
    } catch (err) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        throw new AggregateError([err, rollbackError], 'Payment webhook transaction and rollback failed');
      }
      throw err;
    } finally {
      connection.release();
    }
  });

  return router;
}
