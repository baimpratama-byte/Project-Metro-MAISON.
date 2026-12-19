export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

const viteBaseUrl =
  typeof import.meta !== 'undefined'
  && import.meta.env
  && typeof import.meta.env.VITE_API_BASE_URL === 'string'
    ? import.meta.env.VITE_API_BASE_URL
    : '';

export let BASE_URL = viteBaseUrl || '';
let accessToken = null;

export function setBaseUrl(baseUrl) {
  if (typeof baseUrl !== 'string') throw new TypeError('BASE_URL harus berupa string');
  BASE_URL = baseUrl.replace(/\/+$/, '');
}

export function setAccessToken(token) {
  accessToken = typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function clearAccessToken() {
  accessToken = null;
}

export function getAccessToken() {
  return accessToken;
}

function joinUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_URL}${normalizedPath}`;
}

function toQuery(params) {
  if (!params) return '';
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value));
    }
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

export async function request(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers: customHeaders,
    token,
    skipAuthEvent = false,
    ...fetchOptions
  } = options;

  const headers = new Headers(customHeaders);
  const effectiveToken = token === undefined ? accessToken : token;
  if (effectiveToken) headers.set('Authorization', `Bearer ${effectiveToken}`);

  let requestBody = body;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && body !== null && !isFormData) {
    if (typeof body === 'object' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
      requestBody = JSON.stringify(body);
    }
  }

  let response;
  try {
    response = await fetch(joinUrl(path), {
      ...fetchOptions,
      method,
      headers,
      body: requestBody,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server. Periksa koneksi dan BASE_URL.',
      0,
      null,
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else if (response.status !== 204) {
    data = await response.text();
  }

  if (!response.ok) {
    const message =
      (data && typeof data === 'object' && data.message)
        ? data.message
        : response.status >= 500
          ? `Server backend tidak merespons (kode ${response.status}). Pastikan backend sudah dijalankan dan alamatnya benar.`
          : 'Permintaan gagal';
    if (typeof window !== 'undefined'
        && (response.status === 401 || response.status === 403)
        && !token
        && !skipAuthEvent) {
      clearAccessToken();
      window.dispatchEvent(new CustomEvent('maison:auth-error', {
        detail: { status: response.status, data },
      }));
    }
    throw new ApiError(message, response.status, data);
  }

  return data;
}

function credentialBody({ email, identifier, username, ...rest }) {
  if (email !== undefined || identifier !== undefined) {
    throw new TypeError('Backend Maison hanya menyimpan username, bukan email');
  }
  return { ...rest, ...(username === undefined ? {} : { username: String(username).trim() }) };
}

export const auth = {
  register: (body) =>
    request('/api/auth/register', { method: 'POST', body: credentialBody(body), skipAuthEvent: true }),
  login: (body) =>
    request('/api/auth/login', { method: 'POST', body: credentialBody(body), skipAuthEvent: true }),
  loginStaffOrAllRoles: (body) =>
    request('/login', { method: 'POST', body: credentialBody(body), skipAuthEvent: true }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  logoutAllRoles: () => request('/logout', { method: 'POST' }),
  registerStaff: (body) => request('/register', { method: 'POST', body: credentialBody(body) }),
};

export const customer = {
  getProfile: () => request('/api/customer/profile'),
  getProfileAlias: () => request('/api/customers/me'),
  updateProfile: (body) => request('/api/customer/profile', { method: 'PUT', body }),
  patchProfile: (body) => request('/api/customers/me', { method: 'PATCH', body }),
  changePassword: (body) => request('/api/customer/change-password', { method: 'PATCH', body }),
  changePasswordAlias: (body) => request('/api/customers/me/password', { method: 'PATCH', body }),
};

export const addresses = {
  list: () => request('/api/customer/addresses'),
  create: (body) => request('/api/customer/addresses', { method: 'POST', body }),
};

export const PRODUCT_SORT = Object.freeze({
  NEWEST: 'newest',
  NAME_ASC: 'name_asc',
  PRICE_ASC: 'price_asc',
  PRICE_DESC: 'price_desc',
  TERLARIS: 'terlaris',
});


function normalizeProductFilters(filters = {}) {
  const {
    bestSeller, best_seller,
    terlaris,
    ...rest
  } = filters;
  const out = { ...rest };
  if (bestSeller ?? best_seller) out.best_seller = 'true';
  if (terlaris) out.sort = PRODUCT_SORT.TERLARIS;
  return out;
}

export const catalog = {
  getCategories: () => request('/api/categories'),
  getProducts: (filters) => request(`/api/products${toQuery(normalizeProductFilters(filters))}`),
  getBestSellers: (filters) =>
    request(`/api/products${toQuery(normalizeProductFilters({ ...filters, bestSeller: true, terlaris: true }))}`),
  getProduct: (id) => request(`/api/products/${encodeURIComponent(id)}`),
};

export const cart = {
  get: () => request('/api/cart'),
  addItem: (body) => request('/api/cart/items', { method: 'POST', body }),
  updateItem: (id, body) =>
    request(`/api/cart/items/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  deleteItem: (id) =>
    request(`/api/cart/items/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  clear: () => request('/api/cart', { method: 'DELETE' }),
};

export const checkout = {
  getSummary: () => request('/api/checkout/summary'),
  create: (body) => request('/api/checkout', { method: 'POST', body }),
  cancel: (id) =>
    request(`/api/checkout/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
};

export const payments = {
  create: (body) => request('/api/payments', { method: 'POST', body }),
  get: (id) => request(`/api/payments/${encodeURIComponent(id)}`),
  webhook: (body) => request('/api/payments/webhook', { method: 'POST', body }),
};

// Pemesanan via WhatsApp
let whatsappNumber = typeof import.meta !== 'undefined'
  && import.meta.env
  && typeof import.meta.env.VITE_WHATSAPP_NUMBER === 'string'
  ? import.meta.env.VITE_WHATSAPP_NUMBER
  : '';

export function normalizePhone(phone) {
  let digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return digits;
}

export function setWhatsAppNumber(phone) {
  whatsappNumber = normalizePhone(phone);
}

export function getWhatsAppNumber() {
  return normalizePhone(whatsappNumber);
}

const rupiah = (value) =>
  `Rp${Number(value ?? 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })}`;

function pickItems(source) {
  return source?.items || source?.detail || source?.detail_transaksi || source?.cart?.items || [];
}

// Menerima pesanan (detail order) atau respons keranjang
export function buildWhatsAppOrderMessage(source, { nama, alamat, catatan, totalLabel = 'Total' } = {}) {
  const items = pickItems(source);
  const order = source?.order || source;
  const lines = ['Hallo, saya ingin memesan:'];
  if (order?.kode_transaksi) lines.push(`Kode pesanan: ${order.kode_transaksi}`);
  lines.push('');
  items.forEach((item, i) => {
    const name = [item.nama_produk ?? item.produk?.nama_produk, item.nama_varian ?? item.varian?.nama_varian]
      .filter(Boolean).join(' - ') || `Item ${i + 1}`;
    const qty = item.jumlah ?? item.qty ?? 1;
    const price = item.harga ?? item.harga_satuan;
    const subtotal = item.subtotal ?? (price != null ? Number(price) * Number(qty) : null);
    lines.push(`${i + 1}. ${name} x${qty}${subtotal != null ? ` = ${rupiah(subtotal)}` : ''}`);
  });
  const total = order?.total_harga ?? order?.total ?? source?.total;
  if (total != null) lines.push('', `${totalLabel}: ${rupiah(total)}`);
  const metode = order?.pembayaran?.metode_pembayaran;
  if (metode) lines.push(`Pembayaran: ${String(metode).toUpperCase()}`);
  const note = catatan ?? order?.catatan_pesanan;
  if (note) lines.push(`Catatan: ${note}`);
  if (nama) lines.push(`Atas nama: ${nama}`);
  if (alamat) lines.push(`Alamat: ${alamat}`);
  lines.push('', 'Terima kasih.');
  return lines.join('\n');
}

export function buildWhatsAppUrl(message, phone = whatsappNumber) {
  const number = normalizePhone(phone);
  if (!number) throw new Error('Nomor WhatsApp belum diatur. isi VITE_WHATSAPP_NUMBER.');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export const orders = {
  getHistory: (filters) =>
    request(`/api/customer/orders${toQuery(filters)}`),
  getDetail: (id) =>
    request(`/api/customer/orders/${encodeURIComponent(id)}`),
  // Ambil detail pesanan lalu buat link WhatsApp yang isinya sesuai pesanan tersebut.
  getWhatsAppLink: async (id, extra = {}) => {
    const detail = await orders.getDetail(id);
    const order = detail?.order || detail;
    return buildWhatsAppUrl(buildWhatsAppOrderMessage(order, extra), extra.phone);
  },
  // Pesan langsung dari keranjang saat ini 
  getWhatsAppLinkFromCart: async (extra = {}) => {
    const current = await cart.get();
    return buildWhatsAppUrl(buildWhatsAppOrderMessage(current, extra), extra.phone);
  },
  openWhatsApp: (url) => {
    if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener');
  },
};

export async function api(path, options = {}) {
  return request(path, options);
}
