
import {
  auth, cart, catalog, request as rawRequest, setBaseUrl,
} from "./service.js";

export const isMock = false;

const envUrl = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "").replace(/\/api$/, "");
if (envUrl && !import.meta.env.DEV) setBaseUrl(envUrl);

const SESSION = "session"; 

// helper
const flag = (v) => v === true || v === 1 || v === "1" || v === "true";
const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const IMG = (name) => `${import.meta.env.BASE_URL}images/${name}.jpg`;
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const list = (r) => (Array.isArray(r) ? r : r?.data || r?.categories || r?.items || []);

function mapUser(u = {}) {
  return { id: u.id_user ?? u.id, name: u.nama_lengkap ?? u.name ?? "", username: u.username };
}

// produk 
const variantByKey = new Map(); 
const variantIndex = new Map(); 

function mapProduct(p) {
  const id = Number(p.id_product ?? p.id);
  const varian = Array.isArray(p.varian) ? p.varian : [];
  const min = p.harga_min == null ? null : Number(p.harga_min);
  const sizes = varian.map((v) => ({
    label: v.nama_varian,
    extra: min == null ? 0 : Number(v.harga) - min,
    price: Number(v.harga),
    idVariant: v.id_variant,
    available: v.tersedia,
  }));
  varian.forEach((v) => {
    variantByKey.set(`${id}|${v.nama_varian}`, v.id_variant);
    variantIndex.set(Number(v.id_variant), { productId: id, label: v.nama_varian });
  });
  const key = slug(p.nama_produk);
  const image = p.gambar || IMG(key);
  return {
    id,
    name: p.nama_produk,
    category: p.kategori?.nama_kategori ?? p.kategori ?? "",
    desc: p.deskripsi || "",
    price: min ?? 0,
    image,
    gallery: p.gambar ? [p.gambar] : [IMG(key), IMG(`${key}-2`), IMG(`${key}-3`)],
    sizes,
    bestSeller: flag(p.is_best_seller),
    soldOut: p.tersedia === false,
    sales: Number(p.total_terjual ?? 0),
    variants: varian,
  };
}

let categoriesPromise;
async function categoryId(name) {
  categoriesPromise ??= rawRequest("/api/categories").catch((e) => { categoriesPromise = undefined; throw e; });
  const found = list(await categoriesPromise).find((c) => norm(c.nama_kategori ?? c.name) === norm(name));
  return found ? (found.id_category ?? found.id) : null;
}

const SORT = { terlaris: "terlaris", termurah: "price_asc", termahal: "price_desc", terbaru: "newest" };

async function getProducts(sp) {
  const filters = {};
  const cat = sp.get("category");
  if (cat && cat !== "Semua") {
    const id = await categoryId(cat);
    if (id == null) return { data: [], total: 0 };
    filters.category_id = id;
  }
  if (sp.get("q")) filters.search = sp.get("q");
  if (sp.get("min")) filters.min_price = sp.get("min");
  if (sp.get("max")) filters.max_price = sp.get("max");
  if (SORT[sp.get("sort")]) filters.sort = SORT[sp.get("sort")];
  if (sp.get("bestSeller") === "1") filters.bestSeller = true;

  const exclude = sp.get("exclude");
  const limit = Number(sp.get("limit")) || 0;

  let rows = [];
  let total = 0;
  if (limit) {
    const r = await catalog.getProducts({ ...filters, page: 1, limit: limit + (exclude ? 1 : 0) });
    rows = r.data || [];
    total = r.pagination?.total ?? rows.length;
  } else {
    // mengambil semua halaman (Katalog, Favorit, dan Keranjang)
    let page = 1, pages = 1;
    do {
      const r = await catalog.getProducts({ ...filters, page, limit: 50 });
      rows = rows.concat(r.data || []);
      total = r.pagination?.total ?? rows.length;
      pages = r.pagination?.total_pages ?? 1;
      page += 1;
    } while (page <= pages && page <= 20);
  }
  let data = rows.map(mapProduct);
  if (exclude) data = data.filter((p) => String(p.id) !== String(exclude));
  if (limit) data = data.slice(0, limit);
  return { data, total };
}

async function getProduct(id) {
  const r = await catalog.getProduct(id);
  return mapProduct(r.product ?? r);
}

// auth 
async function login({ username, password }) {
  const r = await auth.login({ username, password });
  return { token: SESSION, user: mapUser(r.user) };
}

async function register({ name, username, password }) {
  await auth.register({ nama_lengkap: name, username, password, konfirmasi_password: password });
  return login({ username, password });
}

// keranjang 
async function cartData() {
  const r = await cart.get();
  const items = r?.cart?.items ?? r?.items ?? [];
  if (items.some((i) => (i.id_product ?? i.produk?.id_product ?? i.product?.id_product) == null) && variantIndex.size === 0) {
    await getProducts(new URLSearchParams()); 
  }
  return {
    data: items.map((i) => {
      const idVariant = i.id_variant ?? i.varian?.id_variant;
      const ref = idVariant != null ? variantIndex.get(Number(idVariant)) : undefined;
      return {
        id: i.id_cart_item ?? i.id_item ?? i.id,
        productId: Number(i.id_product ?? i.produk?.id_product ?? i.product?.id_product ?? ref?.productId),
        size: i.nama_varian ?? i.varian?.nama_varian ?? ref?.label,
        qty: Number(i.jumlah ?? i.qty ?? 1),
        productName: i.nama_produk ?? i.produk?.nama_produk ?? i.product?.name,
        category: i.nama_kategori ?? i.kategori?.nama_kategori ?? i.product?.category,
        image: i.gambar ?? i.product?.image,
        price: Number(i.harga_satuan ?? i.harga ?? 0),
        subtotal: Number(i.subtotal ?? 0),
        available: i.tersedia,
      };
    }),
  };
}

async function resolveVariant(productId, size) {
  const key = `${productId}|${size}`;
  if (!variantByKey.has(key)) await getProduct(productId);
  const id = variantByKey.get(key);
  if (id == null) throw new Error("Varian produk tidak ditemukan.");
  return id;
}


export async function request(path, { method = "GET", body } = {}) {
  const url = new URL(path, "http://local");
  const p = url.pathname;
  const sp = url.searchParams;
  const m = method.toUpperCase();
  let match;

  if (p === "/auth/login" && m === "POST") return login(body);
  if (p === "/auth/register" && m === "POST") return register(body);
  if (p === "/auth/logout" && m === "POST") return auth.logout();

  if (p === "/categories" && m === "GET") return catalog.getCategories();
  if (p === "/products" && m === "GET") return getProducts(sp);
  if ((match = p.match(/^\/products\/([^/]+)$/)) && m === "GET") return getProduct(match[1]);

  if (p === "/cart" && m === "GET") return cartData();
  if (p === "/cart" && m === "POST") {
    const idVariant = await resolveVariant(body.productId, body.size);
    await cart.addItem({ id_variant: idVariant, jumlah: body.qty });
    return cartData();
  }
  if ((match = p.match(/^\/cart\/([^/]+)$/))) {
    if (m === "PATCH") await cart.updateItem(match[1], { jumlah: body.qty });
    else if (m === "DELETE") await cart.deleteItem(match[1]);
    else throw new Error(`Metode tidak didukung: ${m} ${p}`);
    return cartData();
  }

  throw new Error(`Endpoint belum dipetakan: ${m} ${p}`);
}
