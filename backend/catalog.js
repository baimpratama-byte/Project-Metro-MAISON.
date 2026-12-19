import express from 'express';

const ALLOWED_QUERY_FIELDS = [
  'page', 'limit', 'category_id', 'search', 'min_price', 'max_price', 'in_stock', 'best_seller', 'sort',
];

function positiveInteger(value, defaultValue) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^[1-9]\d*$/u.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function priceFilter(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d{1,10}(?:\.\d{1,2})?$/u.test(value)) return null;
  return value;
}

function priceToMinor(value) {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function activeVariantFilter() {
  return `EXISTS (
    SELECT 1 FROM varian_produk v_filter
    WHERE v_filter.id_product = p.id_product
      AND v_filter.status_varian = 'active'`;
}

const ORDER_BY = {
  newest: 'p.created_at DESC, p.id_product DESC',
  name_asc: 'p.nama_produk ASC, p.id_product ASC',
  price_asc: 'va.minimum_price IS NULL, va.minimum_price ASC, p.id_product DESC',
  price_desc: 'va.minimum_price IS NULL, va.minimum_price DESC, p.id_product DESC',
  terlaris: 'COALESCE(sales.total_sold, 0) DESC, p.created_at DESC, p.id_product DESC',
};

function buildFilters(query) {
  if (Object.keys(query).some((field) => !ALLOWED_QUERY_FIELDS.includes(field))) {
    return { error: 'Filter query tidak didukung' };
  }

  const conditions = ["p.status_produk = 'active'"];
  const params = [];
  const categoryId = positiveInteger(query.category_id, undefined);
  if (categoryId === null) return { error: 'category_id harus bilangan bulat positif' };
  if (categoryId !== undefined) {
    conditions.push('p.id_category = ?');
    params.push(categoryId);
  }

  if (query.search !== undefined) {
    if (typeof query.search !== 'string' || query.search.trim().length > 100) {
      return { error: 'search maksimal 100 karakter' };
    }
    if (query.search.trim()) {
      const term = `%${query.search.trim()}%`;
      conditions.push('(p.nama_produk LIKE ? OR p.deskripsi LIKE ?)');
      params.push(term, term);
    }
  }

  const minPrice = priceFilter(query.min_price);
  const maxPrice = priceFilter(query.max_price);
  if (minPrice === null || maxPrice === null) {
    return { error: 'min_price dan max_price harus nominal non-negatif dengan maksimal 2 desimal' };
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    if (minPrice !== undefined && maxPrice !== undefined
        && priceToMinor(minPrice) > priceToMinor(maxPrice)) {
      return { error: 'min_price tidak boleh melebihi max_price' };
    }
    let condition = activeVariantFilter();
    if (minPrice !== undefined) {
      condition += ' AND v_filter.harga >= ?';
      params.push(minPrice);
    }
    if (maxPrice !== undefined) {
      condition += ' AND v_filter.harga <= ?';
      params.push(maxPrice);
    }
    conditions.push(`${condition})`);
  }

  if (query.in_stock !== undefined) {
    if (query.in_stock !== 'true' && query.in_stock !== 'false') {
      return { error: 'in_stock harus true atau false' };
    }
    let condition = activeVariantFilter();
    condition += ' AND v_filter.stok > 0)';
    conditions.push(query.in_stock === 'true' ? condition : `NOT ${condition}`);
  }

  if (query.best_seller !== undefined) {
    if (query.best_seller !== 'true' && query.best_seller !== 'false') {
      return { error: 'best_seller harus true atau false' };
    }
    conditions.push(query.best_seller === 'true'
      ? 'COALESCE(sales.total_sold, 0) > 0'
      : 'COALESCE(sales.total_sold, 0) = 0');
  }

  const sort = query.sort ?? 'newest';
  if (typeof sort !== 'string' || !Object.hasOwn(ORDER_BY, sort)) {
    return { error: 'sort harus newest, name_asc, price_asc, price_desc, atau terlaris' };
  }

  return {
    conditions: conditions.join(' AND '),
    params,
    sort,
  };
}

async function loadVariants(database, products) {
  if (products.length === 0) return new Map();
  const placeholders = products.map(() => '?').join(', ');
  const productIds = products.map((product) => product.id_product);
  const [rows] = await database.execute(
    `SELECT id_variant, id_product, nama_varian, sku, harga, stok
     FROM varian_produk
     WHERE status_varian = 'active' AND id_product IN (${placeholders})
     ORDER BY id_product, nama_varian, id_variant`,
    productIds,
  );
  const variantsByProduct = new Map(productIds.map((id) => [String(id), []]));
  for (const row of rows) {
    variantsByProduct.get(String(row.id_product)).push({
      id_variant: row.id_variant,
      nama_varian: row.nama_varian,
      sku: row.sku,
      harga: row.harga,
      stok: row.stok,
      tersedia: Number(row.stok) > 0,
    });
  }
  return variantsByProduct;
}

function productResponse(row, variants) {
  return {
    id_product: row.id_product,
    nama_produk: row.nama_produk,
    deskripsi: row.deskripsi,
    gambar: row.gambar,
    kategori: {
      id_category: row.id_category,
      nama_kategori: row.nama_kategori,
    },
    harga_min: row.minimum_price,
    harga_max: row.maximum_price,
    stok_total: Number(row.total_stock ?? 0),
    total_terjual: Number(row.total_sold ?? 0),
    is_best_seller: Number(row.total_sold ?? 0) > 0,
    tersedia: variants.some((variant) => variant.tersedia),
    varian: variants,
  };
}

function productFrom() {
  return `FROM produk p
          JOIN kategori c ON c.id_category = p.id_category
          LEFT JOIN (
            SELECT id_product, MIN(harga) AS minimum_price,
                   MAX(harga) AS maximum_price, SUM(stok) AS total_stock
            FROM varian_produk
            WHERE status_varian = 'active'
            GROUP BY id_product
          ) va ON va.id_product = p.id_product
          LEFT JOIN (
            SELECT v.id_product, SUM(d.jumlah) AS total_sold
            FROM detail_transaksi d
            JOIN transaksi s ON s.id_sale = d.id_sale
            JOIN varian_produk v ON v.id_variant = d.id_variant
            WHERE s.status_transaksi <> 'cancelled'
            GROUP BY v.id_product
          ) sales ON sales.id_product = p.id_product`;
}

export function createCatalogRouter(database) {
  const router = express.Router();

  router.get('/categories', async (req, res) => {
    const [rows] = await database.execute(
      `SELECT c.id_category, c.nama_kategori, c.deskripsi,
              COUNT(DISTINCT p.id_product) AS jumlah_produk
       FROM kategori c
       LEFT JOIN produk p
         ON p.id_category = c.id_category AND p.status_produk = 'active'
       GROUP BY c.id_category, c.nama_kategori, c.deskripsi
       ORDER BY c.nama_kategori, c.id_category`,
    );
    res.json({ data: rows });
  });

  router.get('/products', async (req, res) => {
    const filters = buildFilters(req.query);
    if (filters.error) return res.status(400).json({ message: filters.error });

    const page = positiveInteger(req.query.page, 1);
    const limit = positiveInteger(req.query.limit, 12);
    if (page === null || page > 1_000_000) {
      return res.status(400).json({ message: 'page harus bilangan bulat positif yang valid' });
    }
    if (limit === null || limit > 50) {
      return res.status(400).json({ message: 'limit harus berada di antara 1 dan 50' });
    }

    const [countRows] = await database.execute(
      `SELECT COUNT(*) AS total ${productFrom()} WHERE ${filters.conditions}`,
      filters.params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (page - 1) * limit;
    const [rows] = await database.execute(
      `SELECT p.id_product, p.nama_produk, p.deskripsi, p.gambar,
              p.id_category, c.nama_kategori, va.minimum_price, va.maximum_price,
              COALESCE(va.total_stock, 0) AS total_stock,
              COALESCE(sales.total_sold, 0) AS total_sold
       ${productFrom()}
       WHERE ${filters.conditions}
       ORDER BY ${ORDER_BY[filters.sort]}
       LIMIT ? OFFSET ?`,
      [...filters.params, limit, offset],
    );
    const variantsByProduct = await loadVariants(database, rows);
    const products = rows.map((row) =>
      productResponse(row, variantsByProduct.get(String(row.id_product)) ?? []));

    res.json({
      data: products,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit),
      },
    });
  });

  router.get('/products/:id', async (req, res) => {
    const productId = positiveInteger(req.params.id, undefined);
    if (productId === null) return res.status(400).json({ message: 'id produk tidak valid' });

    const [rows] = await database.execute(
      `SELECT p.id_product, p.nama_produk, p.deskripsi, p.gambar,
              p.id_category, c.nama_kategori, va.minimum_price, va.maximum_price,
              COALESCE(va.total_stock, 0) AS total_stock,
              COALESCE(sales.total_sold, 0) AS total_sold
       ${productFrom()}
       WHERE p.status_produk = 'active' AND p.id_product = ?`,
      [productId],
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Produk tidak ditemukan' });

    const variantsByProduct = await loadVariants(database, rows);
    const product = productResponse(
      rows[0],
      variantsByProduct.get(String(rows[0].id_product)) ?? [],
    );
    res.json({ product });
  });

  return router;
}
