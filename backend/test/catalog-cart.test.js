import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import session from 'express-session';
import { createApp } from '../app.js';
import { hashPassword } from '../auth.js';

class CommerceDatabase {
  constructor(users) {
    this.users = users;
    this.products = [
      {
        id_product: 1,
        nama_produk: 'Caffe Latte',
        deskripsi: 'Coffee with milk',
        gambar: null,
        id_category: 2,
        nama_kategori: 'Coffee',
        status_produk: 'active',
        minimum_price: '28000.00',
        maximum_price: '28000.00',
        total_stock: 3,
        total_sold: 8,
      },
      {
        id_product: 2,
        nama_produk: 'Seasonal Dessert',
        deskripsi: null,
        gambar: null,
        id_category: 1,
        nama_kategori: 'Dessert',
        status_produk: 'active',
        minimum_price: null,
        maximum_price: null,
        total_stock: 0,
        total_sold: 0,
      },
    ];
    this.variants = [
      {
        id_variant: 1,
        id_product: 1,
        nama_varian: 'Regular',
        sku: 'COF-LAT-REG',
        harga: '28000.00',
        stok: 3,
        status_varian: 'active',
        status_produk: 'active',
      },
      {
        id_variant: 2,
        id_product: 1,
        nama_varian: 'Large',
        sku: 'COF-LAT-LRG',
        harga: '32000.00',
        stok: 0,
        status_varian: 'active',
        status_produk: 'active',
      },
      {
        id_variant: 3,
        id_product: 1,
        nama_varian: 'Discontinued',
        sku: 'COF-LAT-OLD',
        harga: '25000.00',
        stok: 20,
        status_varian: 'inactive',
        status_produk: 'active',
      },
    ];
    this.categories = [
      { id_category: 1, nama_kategori: 'Dessert', deskripsi: null, jumlah_produk: 1 },
      { id_category: 2, nama_kategori: 'Coffee', deskripsi: null, jumlah_produk: 1 },
    ];
    this.carts = [];
    this.items = [];
    this.nextCartId = 1;
    this.nextItemId = 1;
    this.queries = [];
  }

  async execute(sql, params = []) {
    const query = sql.replace(/\s+/g, ' ').trim();
    this.queries.push({ query, params });

    if (query.includes('WHERE u.username = ?')) {
      const user = this.users.find((item) =>
        item.username === params[0] && (params[1] === undefined || item.id_role === params[1]));
      return [[user ? this.withRole(user) : undefined].filter(Boolean), []];
    }
    if (query.includes('WHERE u.id_user = ? AND u.status_aktif = 1')) {
      const user = this.users.find((item) => item.id_user === params[0] && item.status_aktif);
      return [[user ? this.withRole(user) : undefined].filter(Boolean), []];
    }
    if (query.startsWith('SELECT COUNT(*) AS total FROM produk')) {
      return [[{ total: this.products.length }], []];
    }
    if (query.includes('FROM kategori c LEFT JOIN produk p')) return [this.categories, []];
    if (query.includes('LEFT JOIN ( SELECT id_product, MIN(harga)')) {
      const productId = query.includes('p.id_product = ?') ? params[params.length - 1] : null;
      const rows = productId === null
        ? this.products
        : this.products.filter((product) => product.id_product === productId);
      return [rows.filter((product) => product.id_product === 1 || product.status_produk === 'active'), []];
    }
    if (query.startsWith('SELECT id_variant, id_product, nama_varian, sku, harga, stok')) {
      const productIds = params.map(Number);
      return [
        this.variants
          .filter((variant) => variant.status_varian === 'active' && productIds.includes(variant.id_product))
          .map(({ id_variant, id_product, nama_varian, sku, harga, stok }) =>
            ({ id_variant, id_product, nama_varian, sku, harga, stok })),
        [],
      ];
    }

    if (query.startsWith('INSERT INTO keranjang')) {
      let cart = this.carts.find((item) => item.id_user === params[0]);
      if (!cart) {
        cart = { id_cart: this.nextCartId++, id_user: params[0] };
        this.carts.push(cart);
      }
      return [{ insertId: cart.id_cart }, []];
    }
    if (query.startsWith('SELECT id_cart FROM keranjang WHERE id_user = ?')) {
      const cart = this.carts.find((item) => item.id_user === params[0]);
      return [[cart ? { id_cart: cart.id_cart } : undefined].filter(Boolean), []];
    }
    if (query.includes('WHERE v.id_variant = ? FOR UPDATE')) {
      const variant = this.variants.find((item) => item.id_variant === params[0]);
      return [[variant ? { ...variant } : undefined].filter(Boolean), []];
    }
    if (query.startsWith('SELECT id_cart_item, jumlah FROM detail_keranjang')) {
      const item = this.items.find((row) => row.id_cart === params[0] && row.id_variant === params[1]);
      return [[item ? { id_cart_item: item.id_cart_item, jumlah: item.jumlah } : undefined].filter(Boolean), []];
    }
    if (query.startsWith('INSERT INTO detail_keranjang')) {
      this.items.push({
        id_cart_item: this.nextItemId++,
        id_cart: params[0],
        id_variant: params[1],
        jumlah: params[2],
      });
      return [{ insertId: this.nextItemId - 1 }, []];
    }
    if (query.startsWith('UPDATE detail_keranjang SET jumlah = ?')) {
      const item = this.items.find((row) => row.id_cart_item === params[1] && row.id_cart === params[2]);
      if (item) item.jumlah = params[0];
      return [{ affectedRows: item ? 1 : 0 }, []];
    }
    if (query.startsWith('SELECT ci.id_cart_item, ci.jumlah, v.id_variant, v.id_product')) {
      const cartId = params[0];
      return [
        this.items
          .filter((item) => item.id_cart === cartId)
          .map((item) => this.cartRow(item)),
        [],
      ];
    }
    if (query.startsWith('SELECT ci.id_cart_item, ci.id_cart, ci.id_variant')) {
      const [itemId, userId] = params;
      const item = this.items.find((row) => String(row.id_cart_item) === itemId);
      const cart = item && this.carts.find((row) => row.id_cart === item.id_cart && row.id_user === userId);
      if (!item || !cart) return [[], []];
      const variant = this.variants.find((row) => row.id_variant === item.id_variant);
      return [[{
        id_cart_item: item.id_cart_item,
        id_cart: item.id_cart,
        id_variant: item.id_variant,
        stok: variant.stok,
        status_varian: variant.status_varian,
        status_produk: variant.status_produk,
      }], []];
    }
    if (query.startsWith('DELETE ci FROM detail_keranjang ci JOIN keranjang k') && query.includes('WHERE k.id_user = ?')) {
      const userId = params[0];
      const ownedCartIds = this.carts.filter((row) => row.id_user === userId).map((row) => row.id_cart);
      const before = this.items.length;
      this.items = this.items.filter((item) => !ownedCartIds.includes(item.id_cart));
      return [{ affectedRows: before - this.items.length }, []];
    }
    if (query.startsWith('DELETE ci FROM detail_keranjang ci JOIN keranjang k')) {
      const [itemId, userId] = params;
      const index = this.items.findIndex((item) => {
        const cart = this.carts.find((row) => row.id_cart === item.id_cart && row.id_user === userId);
        return cart && String(item.id_cart_item) === itemId;
      });
      if (index === -1) return [{ affectedRows: 0 }, []];
      this.items.splice(index, 1);
      return [{ affectedRows: 1 }, []];
    }

    throw new Error(`Unexpected SQL in commerce test database: ${query}`);
  }

  async getConnection() {
    let snapshot;
    return {
      beginTransaction: async () => {
        snapshot = structuredClone({ carts: this.carts, items: this.items });
      },
      execute: (sql, params) => this.execute(sql, params),
      commit: async () => { snapshot = undefined; },
      rollback: async () => {
        if (snapshot) {
          this.carts = snapshot.carts;
          this.items = snapshot.items;
          this.nextCartId = Math.max(0, ...this.carts.map((row) => row.id_cart)) + 1;
          this.nextItemId = Math.max(0, ...this.items.map((row) => row.id_cart_item)) + 1;
        }
      },
      release: () => {},
    };
  }

  cartRow(item) {
    const variant = this.variants.find((row) => row.id_variant === item.id_variant);
    const product = this.products.find((row) => row.id_product === variant.id_product);
    return {
      id_cart_item: item.id_cart_item,
      jumlah: item.jumlah,
      id_variant: variant.id_variant,
      id_product: product.id_product,
      nama_varian: variant.nama_varian,
      sku: variant.sku,
      harga: variant.harga,
      stok: variant.stok,
      status_varian: variant.status_varian,
      nama_produk: product.nama_produk,
      gambar: product.gambar,
      status_produk: variant.status_produk,
      id_category: product.id_category,
      nama_kategori: product.nama_kategori,
    };
  }

  withRole(user) {
    return { ...user, nama_role: 'Pelanggan' };
  }
}

async function startServer(t, database, appOptions = {}) {
  const app = createApp({
    ...appOptions,
    database,
    sessionStore: new session.MemoryStore(),
    sessionSecret: 'catalog-test-secret-with-more-than-thirty-two-characters',
    authRateLimit: 50,
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

async function send(baseUrl, route, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    response,
    body: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  };
}

async function customerCookie(baseUrl, username, password = 'customer-password-123') {
  const login = await send(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  assert.equal(login.response.status, 200);
  return login.cookie;
}

test('catalog returns active variants and handles products without variants', async (t) => {
  const database = new CommerceDatabase([]);
  const baseUrl = await startServer(t, database);

  const response = await send(baseUrl, '/api/products?page=1&limit=2&sort=price_asc');
  assert.equal(response.response.status, 200);
  assert.equal(response.body.data.length, 2);
  assert.equal(response.body.pagination.total, 2);
  assert.equal(response.body.data[0].varian.length, 2);
  assert.equal(response.body.data[0].varian[0].id_variant, 1);
  assert.equal(response.body.data[0].varian[0].tersedia, true);
  assert.equal(response.body.data[0].varian[1].tersedia, false);

  const filtered = await send(
    baseUrl,
    '/api/products?category_id=2&search=coffee&min_price=20000&max_price=30000&in_stock=true',
  );
  assert.equal(filtered.response.status, 200);
  const filteredQuery = database.queries.find(({ query }) =>
    query.includes('p.nama_produk LIKE ?') && query.includes('LIMIT ? OFFSET ?'));
  assert.deepEqual(filteredQuery.params, [2, '%coffee%', '%coffee%', '20000', '30000', 12, 0]);

  const noVariant = await send(baseUrl, '/api/products/2');
  assert.equal(noVariant.response.status, 200);
  assert.deepEqual(noVariant.body.product.varian, []);
  assert.equal(noVariant.body.product.harga_min, null);
  assert.equal(noVariant.body.product.tersedia, false);

  const invalidFilter = await send(baseUrl, '/api/products?limit=100');
  assert.equal(invalidFilter.response.status, 400);
  const reversedPrices = await send(
    baseUrl,
    '/api/products?min_price=9999999999.98&max_price=9999999999.97',
  );
  assert.equal(reversedPrices.response.status, 400);
});

test('catalog derives best sellers and sales order from non-cancelled transactions', async (t) => {
  const database = new CommerceDatabase([]);
  const baseUrl = await startServer(t, database);

  const response = await send(baseUrl, '/api/products?best_seller=true&sort=terlaris');
  assert.equal(response.response.status, 200);
  assert.equal(response.body.data[0].total_terjual, 8);
  assert.equal(response.body.data[0].is_best_seller, true);
  assert.equal(response.body.data[1].total_terjual, 0);
  assert.equal(response.body.data[1].is_best_seller, false);
  const productQuery = database.queries.find(({ query }) =>
    query.includes('ORDER BY COALESCE(sales.total_sold, 0) DESC'));
  assert.ok(productQuery);
  assert.match(productQuery.query, /s\.status_transaksi <> 'cancelled'/);
  assert.match(productQuery.query, /COALESCE\(sales\.total_sold, 0\) > 0/);
});

test('configured credentialed CORS accepts only allowlisted preflight origins', async (t) => {
  const baseUrl = await startServer(t, new CommerceDatabase([]), {
    corsOrigins: ['https://shop.example'],
    secureCookies: true,
    cookieSameSite: 'none',
  });

  const allowed = await fetch(`${baseUrl}/api/cart`, {
    method: 'OPTIONS',
    headers: {
      origin: 'https://shop.example',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'content-type',
    },
  });
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://shop.example');
  assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true');

  const denied = await fetch(`${baseUrl}/api/cart`, {
    method: 'OPTIONS',
    headers: { origin: 'https://untrusted.example' },
  });
  assert.equal(denied.status, 403);
});

test('cart is customer-owned, uses database prices, and enforces variant stock', async (t) => {
  const database = new CommerceDatabase([
    {
      id_user: 10,
      id_role: 4,
      nama_lengkap: 'Customer One',
      username: 'customer-one',
      username: 'customer-one',
      password: await hashPassword('customer-password-123'),
      status_aktif: 1,
    },
    {
      id_user: 20,
      id_role: 4,
      nama_lengkap: 'Customer Two',
      username: 'customer-two',
      username: 'customer-two',
      password: await hashPassword('customer-password-123'),
      status_aktif: 1,
    },
  ]);
  const baseUrl = await startServer(t, database);
  const cookieOne = await customerCookie(baseUrl, 'customer-one');
  const cookieTwo = await customerCookie(baseUrl, 'customer-two');

  const added = await send(baseUrl, '/api/cart/items', {
    method: 'POST',
    cookie: cookieOne,
    body: { id_variant: 1, jumlah: 2, harga: 1 },
  });
  assert.equal(added.response.status, 400);

  const firstAdd = await send(baseUrl, '/api/cart/items', {
    method: 'POST',
    cookie: cookieOne,
    body: { id_variant: 1, jumlah: 2 },
  });
  assert.equal(firstAdd.response.status, 201);
  assert.equal(firstAdd.body.cart.items[0].harga_satuan, '28000.00');
  assert.equal(firstAdd.body.cart.total, '56000.00');
  const itemId = firstAdd.body.cart.items[0].id_cart_item;

  const secondAdd = await send(baseUrl, '/api/cart/items', {
    method: 'POST',
    cookie: cookieOne,
    body: { id_variant: 1, jumlah: 1 },
  });
  assert.equal(secondAdd.response.status, 200);
  assert.equal(secondAdd.body.cart.items.length, 1);
  assert.equal(secondAdd.body.cart.items[0].jumlah, 3);
  assert.equal(secondAdd.body.cart.total, '84000.00');

  const unavailable = await send(baseUrl, '/api/cart/items', {
    method: 'POST',
    cookie: cookieOne,
    body: { id_variant: 2, jumlah: 1 },
  });
  assert.equal(unavailable.response.status, 409);

  const otherCart = await send(baseUrl, '/api/cart', { cookie: cookieTwo });
  assert.equal(otherCart.response.status, 200);
  assert.deepEqual(otherCart.body.cart.items, []);

  const forbiddenUpdate = await send(baseUrl, `/api/cart/items/${itemId}`, {
    method: 'PUT',
    cookie: cookieTwo,
    body: { jumlah: 1 },
  });
  assert.equal(forbiddenUpdate.response.status, 404);
  const forbiddenDelete = await send(baseUrl, `/api/cart/items/${itemId}`, {
    method: 'DELETE',
    cookie: cookieTwo,
  });
  assert.equal(forbiddenDelete.response.status, 404);

  const tooMany = await send(baseUrl, `/api/cart/items/${itemId}`, {
    method: 'PUT',
    cookie: cookieOne,
    body: { jumlah: 4 },
  });
  assert.equal(tooMany.response.status, 409);

  const deleted = await send(baseUrl, `/api/cart/items/${itemId}`, {
    method: 'DELETE',
    cookie: cookieOne,
  });
  assert.equal(deleted.response.status, 200);
  assert.deepEqual(deleted.body.cart.items, []);

  const unauthenticated = await send(baseUrl, '/api/cart');
  assert.equal(unauthenticated.response.status, 401);

  const addForClear = await send(baseUrl, '/api/cart/items', {
    method: 'POST',
    cookie: cookieOne,
    body: { id_variant: 1, jumlah: 1 },
  });
  assert.equal(addForClear.response.status, 201);
  const cleared = await send(baseUrl, '/api/cart', {
    method: 'DELETE',
    cookie: cookieOne,
  });
  assert.equal(cleared.response.status, 200);
  assert.deepEqual(cleared.body.cart.items, []);
  assert.equal(database.items.length, 0);
});
