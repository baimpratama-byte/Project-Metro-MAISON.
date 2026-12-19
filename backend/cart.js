import express from 'express';
import { hasOnlyFields, isRecord } from './validators.js';

function positiveInt(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= 4_294_967_295;
}

function cartItemId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/u.test(value);
}

function moneyToMinor(value) {
  const amount = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/u.test(amount)) {
    throw new Error('Harga produk memiliki format database yang tidak valid');
  }
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function minorToMoney(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

function emptyCart() {
  return {
    items: [],
    item_count: 0,
    subtotal: '0.00',
    total: '0.00',
    dapat_dipesan: false,
  };
}

function mapCart(rows) {
  let totalMinor = 0n;
  let itemCount = 0;
  const items = rows.map((row) => {
    const stock = Number(row.stok);
    const quantity = Number(row.jumlah);
    const subtotalMinor = moneyToMinor(row.harga) * BigInt(quantity);
    totalMinor += subtotalMinor;
    itemCount += quantity;
    const available = row.status_produk === 'active'
      && row.status_varian === 'active'
      && stock > 0
      && quantity <= stock;

    return {
      id_cart_item: row.id_cart_item,
      id_product: row.id_product,
      id_variant: row.id_variant,
      nama_produk: row.nama_produk,
      gambar: row.gambar,
      id_category: row.id_category,
      nama_kategori: row.nama_kategori,
      nama_varian: row.nama_varian,
      sku: row.sku,
      harga_satuan: row.harga,
      jumlah: quantity,
      subtotal: minorToMoney(subtotalMinor),
      stok_tersedia: stock,
      tersedia: available,
    };
  });
  const subtotal = minorToMoney(totalMinor);
  return {
    items,
    item_count: itemCount,
    subtotal,
    total: subtotal,
    dapat_dipesan: items.length > 0 && items.every((item) => item.tersedia),
  };
}

async function findCartId(database, userId) {
  const [rows] = await database.execute(
    'SELECT id_cart FROM keranjang WHERE id_user = ?',
    [userId],
  );
  return rows[0]?.id_cart ?? null;
}

async function lockOrCreateCart(connection, userId) {
  await connection.execute(
    `INSERT INTO keranjang (id_user)
     VALUES (?)
     ON DUPLICATE KEY UPDATE id_cart = LAST_INSERT_ID(id_cart)`,
    [userId],
  );
  const [rows] = await connection.execute(
    'SELECT id_cart FROM keranjang WHERE id_user = ? FOR UPDATE',
    [userId],
  );
  if (!rows[0]) throw new Error('Cart pelanggan gagal dibuat atau ditemukan');
  return rows[0].id_cart;
}

async function loadCart(database, cartId) {
  if (cartId === null) return emptyCart();
  const [rows] = await database.execute(
    `SELECT ci.id_cart_item, ci.jumlah,
            v.id_variant, v.id_product, v.nama_varian, v.sku, v.harga, v.stok,
            v.status_varian, p.nama_produk, p.gambar, p.status_produk,
            c.id_category, c.nama_kategori
     FROM detail_keranjang ci
     JOIN varian_produk v ON v.id_variant = ci.id_variant
     JOIN produk p ON p.id_product = v.id_product
     JOIN kategori c ON c.id_category = p.id_category
     WHERE ci.id_cart = ?
     ORDER BY ci.id_cart_item`,
    [cartId],
  );
  return mapCart(rows);
}

async function transactionError(connection, res, status, message) {
  await connection.rollback();
  return res.status(status).json({ message });
}

async function rollbackAfterError(connection, err) {
  try {
    await connection.rollback();
  } catch (rollbackError) {
    throw new AggregateError([err, rollbackError], 'Cart transaction and rollback failed');
  }
}

function validVariant(row) {
  return row && row.status_produk === 'active' && row.status_varian === 'active';
}

function variantStatus(row) {
  if (!row) return { status: 404, message: 'Varian produk tidak ditemukan' };
  if (!validVariant(row)) return { status: 409, message: 'Produk atau varian sedang tidak tersedia' };
  if (Number(row.stok) < 1) return { status: 409, message: 'Stok varian habis' };
  return null;
}

async function currentCart(database, userId) {
  return loadCart(database, await findCartId(database, userId));
}

export async function readCustomerCart(database, userId) {
  return currentCart(database, userId);
}

export function createCartRouter(database, authMiddleware) {
  const router = express.Router();
  router.use(authMiddleware.wajibLogin, authMiddleware.wajibPelanggan);

  router.get('/', async (req, res) => {
    res.json({ cart: await currentCart(database, req.user.id_user) });
  });

  router.post('/items', async (req, res) => {
    if (!hasOnlyFields(req.body, ['id_variant', 'jumlah'])) {
      return res.status(400).json({ message: 'Kirim id_variant dan jumlah saja' });
    }
    const { id_variant, jumlah } = req.body;
    if (!positiveInt(id_variant) || !positiveInt(jumlah)) {
      return res.status(400).json({ message: 'id_variant dan jumlah harus bilangan bulat positif' });
    }

    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();
      const cartId = await lockOrCreateCart(connection, req.user.id_user);
      const [variants] = await connection.execute(
        `SELECT v.id_variant, v.id_product, v.harga, v.stok, v.status_varian,
                p.status_produk
         FROM varian_produk v
         JOIN produk p ON p.id_product = v.id_product
         WHERE v.id_variant = ?
         FOR UPDATE`,
        [id_variant],
      );
      const variant = variants[0];
      const unavailable = variantStatus(variant);
      if (unavailable) {
        return await transactionError(connection, res, unavailable.status, unavailable.message);
      }

      const [existingRows] = await connection.execute(
        `SELECT id_cart_item, jumlah
         FROM detail_keranjang
         WHERE id_cart = ? AND id_variant = ?
         FOR UPDATE`,
        [cartId, id_variant],
      );
      const existing = existingRows[0];
      const nextQuantity = Number(existing?.jumlah ?? 0) + jumlah;
      if (nextQuantity > Number(variant.stok)) {
        return await transactionError(
          connection,
          res,
          409,
          `Jumlah melebihi stok tersedia (${variant.stok})`,
        );
      }

      if (existing) {
        await connection.execute(
          'UPDATE detail_keranjang SET jumlah = ? WHERE id_cart_item = ? AND id_cart = ?',
          [nextQuantity, existing.id_cart_item, cartId],
        );
      } else {
        await connection.execute(
          'INSERT INTO detail_keranjang (id_cart, id_variant, jumlah) VALUES (?, ?, ?)',
          [cartId, id_variant, jumlah],
        );
      }
      await connection.commit();
      const cart = await loadCart(database, cartId);
      res.status(existing ? 200 : 201).json({
        message: existing ? 'Kuantitas item keranjang diperbarui' : 'Item ditambahkan ke keranjang',
        cart,
      });
    } catch (err) {
      await rollbackAfterError(connection, err);
      throw err;
    } finally {
      connection.release();
    }
  });

  router.put('/items/:id', async (req, res) => {
    if (!isRecord(req.body) || !hasOnlyFields(req.body, ['jumlah']) || !positiveInt(req.body.jumlah)) {
      return res.status(400).json({ message: 'jumlah harus bilangan bulat positif' });
    }
    if (!cartItemId(req.params.id)) return res.status(400).json({ message: 'id item keranjang tidak valid' });

    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        `SELECT ci.id_cart_item, ci.id_cart, ci.id_variant,
                v.stok, v.status_varian, p.status_produk
         FROM detail_keranjang ci
         JOIN keranjang k ON k.id_cart = ci.id_cart
         JOIN varian_produk v ON v.id_variant = ci.id_variant
         JOIN produk p ON p.id_product = v.id_product
         WHERE ci.id_cart_item = ? AND k.id_user = ?
         FOR UPDATE`,
        [req.params.id, req.user.id_user],
      );
      const item = rows[0];
      if (!item) return await transactionError(connection, res, 404, 'Item keranjang tidak ditemukan');
      const unavailable = variantStatus({
        ...item,
        id_variant: item.id_variant,
      });
      if (unavailable) {
        return await transactionError(connection, res, unavailable.status, unavailable.message);
      }
      if (req.body.jumlah > Number(item.stok)) {
        return await transactionError(
          connection,
          res,
          409,
          `Jumlah melebihi stok tersedia (${item.stok})`,
        );
      }

      await connection.execute(
        'UPDATE detail_keranjang SET jumlah = ? WHERE id_cart_item = ? AND id_cart = ?',
        [req.body.jumlah, item.id_cart_item, item.id_cart],
      );
      await connection.commit();
      res.json({
        message: 'Kuantitas item keranjang diperbarui',
        cart: await loadCart(database, item.id_cart),
      });
    } catch (err) {
      await rollbackAfterError(connection, err);
      throw err;
    } finally {
      connection.release();
    }
  });

  router.delete('/items/:id', async (req, res) => {
    if (!cartItemId(req.params.id)) return res.status(400).json({ message: 'id item keranjang tidak valid' });
    const [result] = await database.execute(
      `DELETE ci
       FROM detail_keranjang ci
       JOIN keranjang k ON k.id_cart = ci.id_cart
       WHERE ci.id_cart_item = ? AND k.id_user = ?`,
      [req.params.id, req.user.id_user],
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Item keranjang tidak ditemukan' });
    res.json({
      message: 'Item dihapus dari keranjang',
      cart: await currentCart(database, req.user.id_user),
    });
  });

  router.delete('/', async (req, res) => {
    await database.execute(
      `DELETE ci
       FROM detail_keranjang ci
       JOIN keranjang k ON k.id_cart = ci.id_cart
       WHERE k.id_user = ?`,
      [req.user.id_user],
    );
    res.json({
      message: 'Keranjang dikosongkan',
      cart: await currentCart(database, req.user.id_user),
    });
  });

  return router;
}
