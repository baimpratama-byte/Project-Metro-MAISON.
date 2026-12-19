
import http from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT) || 3000;
const CATS = [{ id_category: 1, nama_kategori: "Coffee" }, { id_category: 2, nama_kategori: "Non-Coffee" }, { id_category: 3, nama_kategori: "Dessert" }];
const catOf = (n) => CATS.find((c) => c.nama_kategori === n);

const P = (id, nama, kategori, harga, jual, hari, deskripsi, x = {}) =>
  ({ id, nama, kategori, harga, jual, hari, deskripsi, best: false, kacang: true, gula: false, habis: false, alergen: "Mengandung susu.", ...x });
const PRODUCTS = [
  P(1, "Tiramisu Cup", "Dessert", 35000, 98, 12, "Lapisan krim mascarpone lembut dengan kopi dan taburan kakao, disajikan dingin dalam cup.", { best: true, alergen: "Mengandung susu, telur, dan gluten." }),
  P(2, "Caffe Latte", "Coffee", 28000, 95, 5, "Espresso dengan susu steamed yang lembut dan creamy. Pilihan klasik untuk memulai hari.", { best: true }),
  P(3, "Croissant Almond", "Dessert", 30000, 90, 6, "Croissant berlapis renyah dengan isian krim almond dan taburan almond slice.", { best: true, kacang: false, alergen: "Mengandung almond, susu, telur, dan gluten." }),
  P(4, "Caramel Macchiato", "Coffee", 32000, 85, 4, "Susu vanila, espresso, dan saus karamel yang manis di atasnya."),
  P(5, "Cappuccino", "Coffee", 28000, 80, 3, "Espresso, susu, dan busa tebal yang seimbang. Hangat dan aromatik."),
  P(6, "Es Kopi Susu Gula Aren", "Coffee", 25000, 78, 2, "Kopi susu dingin dengan gula aren asli. Manis legit, segar di siang hari."),
  P(7, "Americano", "Coffee", 22000, 60, 1, "Espresso dengan air panas. Ringan, bersih, dan tanpa tambahan gula.", { gula: true, alergen: "Tidak mengandung susu, kacang, maupun gluten." }),
  P(8, "Matcha Latte", "Non-Coffee", 30000, 70, 7, "Matcha grade kafe dengan susu creamy. Earthy dan lembut."),
  P(9, "Choco Hazelnut", "Non-Coffee", 30000, 48, 8, "Cokelat pekat dengan sirup hazelnut dan susu.", { kacang: false, alergen: "Mengandung hazelnut dan susu." }),
  P(10, "Red Velvet Latte", "Non-Coffee", 29000, 65, 9, "Minuman red velvet dengan susu dan cream cheese foam."),
  P(11, "Lychee Tea", "Non-Coffee", 24000, 40, 10, "Teh segar dengan buah leci. Ringan dan wangi.", { alergen: "Tidak mengandung susu, kacang, maupun gluten." }),
  P(12, "Taro Milk", "Non-Coffee", 28000, 45, 11, "Susu dengan talas ungu yang manis dan creamy."),
  P(13, "Pudding Karamel", "Dessert", 22000, 55, 15, "Puding lembut dengan saus karamel yang sedikit pahit manis.", { alergen: "Mengandung susu dan telur." }),
  P(14, "Cheesecake Berry", "Dessert", 38000, 50, 14, "Cheesecake lembut dengan saus berry segar di atasnya.", { alergen: "Mengandung susu, telur, dan gluten." }),
  P(15, "Choco Lava Cake", "Dessert", 36000, 35, 13, "Kue cokelat hangat dengan isian lava cair di tengahnya.", { habis: true, alergen: "Mengandung susu, telur, dan gluten." }),
];
const variantsOf = (p) => {
  const v = [{ id_variant: p.id * 10, nama_varian: "Regular", sku: `SKU-${p.id}-R`, harga: p.harga }];
  if (p.kategori !== "Dessert") v.push({ id_variant: p.id * 10 + 1, nama_varian: "Large", sku: `SKU-${p.id}-L`, harga: p.harga + 4000 });
  return v.map((x) => ({ ...x, harga: x.harga.toFixed(2), stok: p.habis ? 0 : 50, tersedia: !p.habis }));
};
const toProduct = (p) => {
  const varian = variantsOf(p);
  return {
    id_product: p.id, nama_produk: p.nama, deskripsi: p.deskripsi, gambar: null, kategori: catOf(p.kategori),
    harga_min: varian[0].harga, harga_max: varian.at(-1).harga, stok_total: p.habis ? 0 : 50 * varian.length, tersedia: !p.habis, varian,
    is_best_seller: p.best, bebas_kacang: p.kacang, tanpa_gula: p.gula, total_terjual: p.jual, alergen: p.alergen,
  };
};
const findVariant = (idVariant) => {
  for (const p of PRODUCTS) { const v = variantsOf(p).find((x) => x.id_variant === idVariant); if (v) return { p, v }; }
  return null;
};

// state
const users = new Map([["demo@maison.id", { id_user: 1, nama_lengkap: "Pelanggan Demo", email: "demo@maison.id", password: "maison123" }]]);
let nextUser = 2, nextItem = 1;
const sessions = new Map(); 
const favs = new Map();     
const carts = new Map();    

// util
const send = (res, status, data, headers = {}) => {
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify(data));
};
const readBody = (req) => new Promise((resolve) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve(null); } });
});
const publicUser = (u) => ({ id_user: u.id_user, nama_lengkap: u.nama_lengkap, email: u.email, id_role: 4 });
const cookieSid = (req) => /connect\.sid=([^;]+)/.exec(req.headers.cookie || "")?.[1];

function cartResponse(email) {
  const items = (carts.get(email) || []).map((i) => {
    const { p, v } = findVariant(i.id_variant);
    return { id_cart_item: i.id_cart_item, id_variant: v.id_variant, id_product: p.id, nama_produk: p.nama, nama_varian: v.nama_varian,
      jumlah: i.jumlah, harga: v.harga, subtotal: (Number(v.harga) * i.jumlah).toFixed(2), tersedia: v.tersedia };
  });
  const subtotal = items.reduce((s, i) => s + Number(i.subtotal), 0).toFixed(2);
  return { cart: { items }, item_count: items.reduce((s, i) => s + i.jumlah, 0), subtotal, total: subtotal, dapat_dipesan: items.length > 0 && items.every((i) => i.tersedia) };
}

const SORTS = {
  newest: (a, b) => a.hari - b.hari, name_asc: (a, b) => a.nama.localeCompare(b.nama),
  price_asc: (a, b) => a.harga - b.harga, price_desc: (a, b) => b.harga - a.harga, terlaris: (a, b) => b.jual - a.jual,
};

function listProducts(q) {
  const sort = q.get("sort") || "newest";
  if (!SORTS[sort]) return { error: `Nilai sort tidak valid. Gunakan: ${Object.keys(SORTS).join(", ")}` };
  let rows = PRODUCTS.slice();
  const search = (q.get("search") || "").toLowerCase();
  if (search) rows = rows.filter((p) => `${p.nama} ${p.deskripsi}`.toLowerCase().includes(search));
  if (q.get("category_id")) rows = rows.filter((p) => String(catOf(p.kategori).id_category) === q.get("category_id"));
  if (q.get("min_price")) rows = rows.filter((p) => p.harga >= Number(q.get("min_price")));
  if (q.get("max_price")) rows = rows.filter((p) => p.harga <= Number(q.get("max_price")));
  if (q.get("in_stock") === "true") rows = rows.filter((p) => !p.habis);
  if (q.get("best_seller") === "true") rows = rows.filter((p) => p.best);
  if (q.get("bebas_kacang") === "true") rows = rows.filter((p) => p.kacang);
  if (q.get("tanpa_gula") === "true") rows = rows.filter((p) => p.gula);
  rows.sort(SORTS[sort]);
  const limit = Math.min(Math.max(Number(q.get("limit")) || 12, 1), 50);
  const page = Math.max(Number(q.get("page")) || 1, 1);
  return { data: rows.slice((page - 1) * limit, page * limit).map(toProduct), pagination: { page, limit, total: rows.length, total_pages: Math.max(Math.ceil(rows.length / limit), 1) } };
}

// router 
http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const cors = origin ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS", Vary: "Origin" } : {};
  const out = (s, d, h) => send(res, s, d, { ...cors, ...h });
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }

  const url = new URL(req.url, "http://x");
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const m = req.method;
  const body = ["POST", "PUT", "PATCH"].includes(m) ? await readBody(req) : {};
  if (body === null) return out(400, { message: "Body JSON tidak valid" });
  let match;

  const email = sessions.get(cookieSid(req));
  const me = email && users.get(email);
  const needLogin = () => { if (!me) { out(401, { message: "Silakan login terlebih dahulu" }); return false; } return true; };

  // auth
  if (path === "/api/auth/register" && m === "POST") {
    const { nama_lengkap, password, konfirmasi_password } = body;
    const mail = String(body.email || "").trim().toLowerCase();
    if (!String(nama_lengkap || "").trim()) return out(400, { message: "Nama lengkap wajib diisi" });
    if (!/^\S+@\S+\.\S+$/.test(mail)) return out(400, { message: "Format email tidak valid" });
    if (String(password || "").length < 8) return out(400, { message: "Kata sandi minimal 8 karakter" });
    if (password !== konfirmasi_password) return out(400, { message: "Konfirmasi kata sandi tidak sama" });
    if (users.has(mail)) return out(409, { message: "Email sudah terdaftar" });
    users.set(mail, { id_user: nextUser++, nama_lengkap: nama_lengkap.trim(), email: mail, password });
    return out(201, { message: "Registrasi berhasil" });
  }
  if (path === "/api/auth/login" && m === "POST") {
    const u = users.get(String(body.email || "").trim().toLowerCase());
    if (!u || u.password !== body.password) return out(401, { message: "Email atau kata sandi salah" });
    const sid = randomUUID();
    sessions.set(sid, u.email);
    return out(200, { message: "Login berhasil", user: publicUser(u) }, { "Set-Cookie": `connect.sid=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=28800` });
  }
  if (path === "/api/auth/logout" && m === "POST") {
    sessions.delete(cookieSid(req));
    return out(200, { message: "Logout berhasil" }, { "Set-Cookie": "connect.sid=; Path=/; Max-Age=0" });
  }

  // katalog
  if (path === "/api/categories" && m === "GET") return out(200, CATS);
  if (path === "/api/products" && m === "GET") {
    const r = listProducts(url.searchParams);
    return r.error ? out(400, { message: r.error }) : out(200, r);
  }
  if ((match = path.match(/^\/api\/products\/(\d+)$/)) && m === "GET") {
    const p = PRODUCTS.find((x) => x.id === Number(match[1]));
    return p ? out(200, { product: toProduct(p) }) : out(404, { message: "Produk tidak ditemukan" });
  }

  // favorit
  if (path === "/api/favorites" && m === "GET") {
    if (!needLogin()) return;
    const ids = [...(favs.get(email) || [])];
    return out(200, { data: ids.map((id) => toProduct(PRODUCTS.find((p) => p.id === id))), pagination: { page: 1, limit: 100, total: ids.length, total_pages: 1 } });
  }
  if (path === "/api/favorites" && m === "POST") {
    if (!needLogin()) return;
    const id = Number(body.id_product);
    if (!PRODUCTS.some((p) => p.id === id)) return out(404, { message: "Produk tidak ditemukan" });
    favs.set(email, (favs.get(email) || new Set()).add(id));
    return out(201, { message: "Ditambahkan ke favorit" });
  }
  if ((match = path.match(/^\/api\/favorites\/(\d+)$/)) && m === "DELETE") {
    if (!needLogin()) return;
    favs.get(email)?.delete(Number(match[1]));
    return out(200, { message: "Dihapus dari favorit" });
  }

  // keranjang
  if (path === "/api/cart" && m === "GET") { if (!needLogin()) return; return out(200, cartResponse(email)); }
  if (path === "/api/cart" && m === "DELETE") { if (!needLogin()) return; carts.set(email, []); return out(200, { message: "Keranjang dikosongkan" }); }
  if (path === "/api/cart/items" && m === "POST") {
    if (!needLogin()) return;
    const found = findVariant(Number(body.id_variant));
    const jumlah = Number(body.jumlah);
    if (!found) return out(404, { message: "Varian tidak ditemukan" });
    if (!Number.isInteger(jumlah) || jumlah < 1) return out(400, { message: "Jumlah tidak valid" });
    if (!found.v.tersedia) return out(409, { message: "Stok tidak mencukupi", stok_tersedia: 0 });
    const cart = carts.get(email) || [];
    const exist = cart.find((i) => i.id_variant === found.v.id_variant);
    if (exist) exist.jumlah += jumlah; else cart.push({ id_cart_item: nextItem++, id_variant: found.v.id_variant, jumlah });
    carts.set(email, cart);
    return out(201, { message: "Item ditambahkan ke keranjang", ...cartResponse(email) });
  }
  if ((match = path.match(/^\/api\/cart\/items\/(\d+)$/))) {
    if (!needLogin()) return;
    const cart = carts.get(email) || [];
    const item = cart.find((i) => i.id_cart_item === Number(match[1]));
    if (!item) return out(404, { message: "Item keranjang tidak ditemukan" });
    if (m === "PUT") {
      const jumlah = Number(body.jumlah);
      if (!Number.isInteger(jumlah) || jumlah < 1) return out(400, { message: "Jumlah tidak valid" });
      item.jumlah = jumlah;
      return out(200, { message: "Keranjang diperbarui", ...cartResponse(email) });
    }
    if (m === "DELETE") { carts.set(email, cart.filter((i) => i !== item)); return out(200, { message: "Item dihapus", ...cartResponse(email) }); }
  }

  return out(404, { message: `Endpoint tidak ditemukan: ${m} ${path}` });
}).listen(PORT, () => {
  console.log(`[mock] berjalan di http://localhost:${PORT}`);
});
