# Kontrak API Maison

Frontend memakai cookie session Express (`credentials: include`) dan backend
mengikuti kolom pada `backend/maison.sql`. Konfigurasi ini tidak memerlukan
kolom email atau tabel favorit. Tidak ada proses migration dari aplikasi.

## Pemetaan frontend → backend

| Pemanggilan frontend | Method dan endpoint backend | Body/parameter utama | Bentuk respons |
| --- | --- | --- | --- |
| `request('/auth/register')` | `POST /api/auth/register` | `nama_lengkap`, `username`, `password`, `konfirmasi_password` | `201 { message }` |
| `request('/auth/login')` | `POST /api/auth/login` | `username`, `password` | `{ message, user }` dan session cookie |
| `request('/auth/logout')` | `POST /api/auth/logout` | — | `{ message }` |
| `request('/customer/profile')` / `customer.updateProfile` | `GET` / `PUT /api/customer/profile` | `nama_lengkap`, `username` | `{ user }` atau `{ message, user }` |
| `addresses.list/create` | `GET` / `POST /api/customer/addresses` | kolom alamat yang tersedia | `{ data: [...] }` / `{ address }` |
| `request('/categories')` | `GET /api/categories` | — | `{ data: [...] }` |
| `request('/products?...')` | `GET /api/products` | `category_id`, `search`, `min_price`, `max_price`, `in_stock`, `best_seller`, `sort`, `page`, `limit` | `{ data: [...], pagination }` |
| `request('/products/:id')` | `GET /api/products/:id` | ID produk | `{ product }` |
| `request('/cart')` | `GET /api/cart` | — | `{ cart: { items, subtotal, total, ... } }` |
| `request('/cart', POST)` | `POST /api/cart/items` | Adapter mengubah `productId`/`size` menjadi `id_variant`; body akhir `id_variant`, `jumlah` | `{ message, cart }` |
| `request('/cart/:id', PATCH)` | `PUT /api/cart/items/:id` | Adapter mengubah `qty` menjadi `jumlah` | `{ message, cart }` |
| `request('/cart/:id', DELETE)` | `DELETE /api/cart/items/:id` | ID item keranjang | `{ message, cart }` |
| `checkout.getSummary/create/cancel` | `GET /api/checkout/summary`, `POST /api/checkout`, `POST /api/checkout/:id/cancel` | alamat, metode bayar, catatan | ringkasan atau `{ message, order }` |
| `orders.getHistory/getDetail` | `GET /api/customer/orders`, `GET /api/customer/orders/:id` | filter riwayat / ID pesanan | `{ data, pagination }` / objek pesanan |
| `payments.create/get` | `POST /api/payments`, `GET /api/payments/:id` | `id_sale`, `metode_pembayaran` / ID pembayaran | status/instruksi pembayaran |

`terlaris` mengurutkan berdasarkan jumlah barang terjual dari
`detail_transaksi`, tidak termasuk transaksi `cancelled`. Filter `best_seller`
berarti produk yang sudah pernah terjual. Kolom `gambar` dari database dipakai
apa adanya; bila kosong, frontend memakai gambar lokal berdasarkan slug produk,
dan komponen gambar menampilkan placeholder jika aset tidak tersedia.

## Batasan skema yang dipertahankan

- Login dan registrasi menggunakan `username`: tabel `pengguna` tidak memiliki
  kolom email.
- Tidak ada tabel favorit. Favorit disimpan lokal di browser dan dipisahkan per
  akun; fitur ini tidak tersinkron ke perangkat lain.
- Skema tidak memiliki kolom `is_best_seller`, `bebas_kacang`, atau
  `tanpa_gula`. Data tersebut tidak dikirim atau ditampilkan sebagai fakta.
- Checkout mengambil alamat dari `alamat_pelanggan`; halaman profil menyimpan
  alamat melalui API pelanggan yang memakai tabel tersebut.
- Checkout memakai harga dan stok database; harga browser hanya untuk tampilan.
  Stok dan total dihitung ulang oleh backend sebelum transaksi dibuat.
- Pembayaran `qris` dan `transfer` memerlukan `MIDTRANS_SERVER_KEY` dan
  `MIDTRANS_ENVIRONMENT` yang sesuai. `cash`/`debit` tetap dibuat sebagai
  pembayaran pending karena konfirmasi tidak tersedia lewat frontend.
- API memakai session cookie. Saat development Vite mem-proxy `/api` ke
  `http://localhost:3000` (atau origin `VITE_API_URL`). Deployment lintas
  origin dapat mengatur `CORS_ORIGINS` (daftar origin FE dipisah koma).
  Untuk situs lintas domain, set `SESSION_COOKIE_SAME_SITE=none` dan
  `NODE_ENV=production` agar cookie memakai `Secure`; bila diperlukan,
  aktifkan `TRUST_PROXY=1` di belakang reverse proxy.

## Menjalankan

1. Jalankan backend dari `backend` dengan `.env` lokal yang berisi konfigurasi
   database, `SESSION_SECRET`, dan (opsional) Midtrans.
2. Jalankan `npm run dev` dari `frontend`. Proxy API default menuju
   `http://localhost:3000`; `VITE_API_URL` dapat mengubah target.
3. Uji backend dengan `npm test` di `backend`; uji bundle dan lint dengan
   `npm run build` dan `npm run lint` di `frontend`.
