# Maison Backend

REST API Node.js/Express dengan MariaDB/MySQL. Backend ditujukan untuk skema
`maison` yang didefinisikan di [maison.sql](./maison.sql); aplikasi tidak
menjalankan migration dan tidak memerlukan tabel di luar skema tersebut.

## Menjalankan

1. Import `maison.sql` ke database `maison`.
2. Salin `.env.example` menjadi `.env`, lalu isi konfigurasi database dan
   `SESSION_SECRET` dengan nilai acak minimal 32 karakter. Jangan commit `.env`.
3. Gunakan Node.js 26.12.1, jalankan `npm install`, `npm test`, lalu
   `npm run dev`.

Session cookie `connect.sid` menggunakan `HttpOnly`, `SameSite=Lax`, masa
berlaku 8 jam, dan `Secure` saat `NODE_ENV=production`. Session berada di
memory proses (tidak persisten); deployment multi-instance memerlukan solusi
session store yang terpisah dari tabel bisnis `maison`. Rate limit auth juga
menggunakan memory proses. Perubahan password membatalkan session pengguna
lain di proses yang sama; session store lintas proses memerlukan mekanisme
revokasi bersama jika dikonfigurasi.

Development FE memakai proxy Vite sehingga tidak membutuhkan CORS. Untuk FE
lintas origin, isi `CORS_ORIGINS` dengan origin yang diizinkan, dipisah koma.
Cookie `SameSite=None` hanya diizinkan saat cookie Secure aktif; gunakan
`SESSION_COOKIE_SAME_SITE=none` dengan `NODE_ENV=production` pada deployment
lintas situs. `TRUST_PROXY=1` mengaktifkan satu trusted proxy bila diperlukan.

## Modul dan akses

- `server.js`: lifecycle server dan pool database.
- `app.js`, `auth.js`, `validators.js`: route autentikasi, validasi, dan role.
- `addresses.js`: daftar dan pembuatan alamat pelanggan pada tabel yang ada.
- `catalog.js`: daftar produk, kategori, serta varian aktif.
- `cart.js`: keranjang pelanggan dan penggabungan varian duplikat.
- `checkout.js`: checkout dan pembatalan pending yang atomik.
- `orders.js`: daftar dan detail transaksi milik pelanggan.
- `payment.js`: instruksi Midtrans dan webhook dengan status yang didukung
  kolom pembayaran/transaksi.
- `db.js`: pool `mysql2/promise`.

Autentikasi memakai `pengguna.username` dan `pengguna.password`. Role berasal
dari relasi `pengguna.id_role` ke `peran.id_role`; nama role tidak disimpan
ulang di tabel pengguna. Route pelanggan memeriksa session dan role Pelanggan
(`id_role=4`). Pembuatan akun staf tetap memerlukan Admin.

## Endpoint

| Method | Endpoint | Akses | Tujuan |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Publik | Daftar akun Pelanggan |
| `POST` | `/api/auth/login` | Publik | Login Pelanggan dengan username/password |
| `POST` | `/login` | Publik | Login semua role dengan username/password |
| `POST` | `/api/auth/logout` | Session | Hapus session |
| `GET` | `/api/customer/profile` | Pelanggan | Baca nama dan username |
| `PUT` | `/api/customer/profile` | Pelanggan | Ubah nama dan username |
| `GET`, `POST` | `/api/customer/addresses` | Pelanggan | Daftar dan simpan alamat pelanggan |
| `PATCH` | `/api/customer/change-password` | Pelanggan | Ubah password |
| `GET` | `/api/products`, `/api/products/:id` | Publik | Katalog produk |
| `GET` | `/api/categories` | Publik | Daftar kategori |
| `GET`, `POST`, `PUT`, `DELETE` | `/api/cart` dan `/api/cart/items` | Pelanggan | Kelola keranjang |
| `GET` | `/api/checkout/summary` | Pelanggan | Ringkasan keranjang/alamat |
| `POST` | `/api/checkout` | Pelanggan | Buat transaksi dan pembayaran |
| `POST` | `/api/checkout/:id/cancel` | Pelanggan pemilik | Batalkan transaksi pending |
| `GET` | `/api/customer/orders`, `/api/customer/orders/:id` | Pelanggan | Riwayat dan detail transaksi |
| `POST`, `GET` | `/api/payments`, `/api/payments/:id` | Pelanggan pemilik | Instruksi dan status pembayaran |
| `POST` | `/api/payments/webhook` | Provider | Konfirmasi pembayaran |

Registrasi menerima `nama_lengkap`, `username`, `password`, dan
`konfirmasi_password`; server menetapkan role Pelanggan. Profile tidak menerima
email atau nomor telepon karena keduanya bukan kolom `pengguna`. Nomor telepon
tetap diambil dari `alamat_pelanggan` untuk alamat pengiriman.

Produk terlaris dihitung dari `SUM(detail_transaksi.jumlah)` per produk dengan
mengabaikan transaksi berstatus `cancelled`; tidak diperlukan kolom penanda
tambahan. Filter `best_seller=true` berarti produk yang sudah memiliki penjualan.
Data preferensi seperti bebas kacang/tanpa gula tidak tersedia pada skema dan
tidak disimulasikan oleh API.

Katalog dan keranjang hanya menampilkan/menerima produk serta varian `active`.
Penambahan varian yang telah ada di keranjang menaikkan `jumlah` di bawah
transaksi database dan validasi stok. Checkout mengunci baris keranjang,
alamat, dan varian; memvalidasi status/stok; lalu menyimpan `transaksi`,
`detail_transaksi`, `pembayaran`, mengurangi stok, dan mengosongkan keranjang
dalam satu transaksi database. Error membatalkan seluruh perubahan. Nilai
harga dikalkulasi dari database; diskon bernilai `0.00` dan ongkos kirim tidak
diterapkan karena tidak ada kolom/aturan tarif pada skema.

Nilai metode pembayaran mengikuti ENUM: `cash`, `qris`, `transfer`, `debit`.
Status pembayaran hanya `pending`, `success`, `failed`; status transaksi hanya
`pending`, `paid`, `cancelled`; status pesanan hanya `pending`, `processing`,
`shipped`, `delivered`, `cancelled`.

## Batasan yang berasal dari skema

- Skema tidak memiliki email, nomor telepon pada pengguna, tabel session,
  tabel favorit,
  tabel event pembayaran, tabel idempotensi checkout, tabel riwayat status,
  tabel pengiriman, kolom snapshot detail, atau kolom referensi provider.
- Session dan pembatasan pengulangan checkout/provider tidak dapat disimpan
  pada skema saat ini; retry checkout membuat transaksi baru dan token Midtrans
  hanya dikembalikan pada respons pembuatan instruksi. Webhook menggunakan
  status transaksi/pembayaran sebagai penjaga pemrosesan berulang.
- Skema tidak memiliki status `expired`, `cancelled`, atau `refunded` pada
  pembayaran. Kegagalan/kedaluwarsa provider disimpan sebagai `failed` dan
  transaksi/pesanan dibatalkan; refund tidak dapat diproses dengan representasi
  database saat ini.
- Detail riwayat menggunakan nama produk/varian saat dibaca, bukan snapshot
  saat checkout, karena tabel `detail_transaksi` tidak memiliki kolom snapshot.
- Data pengiriman dan biaya pengiriman tidak tersedia di skema.

Automated tests memakai database palsu untuk menguji validasi, kepemilikan,
transaksi checkout, stok, rollback, dan webhook. Uji integrasi akhir tetap perlu
dijalankan pada MariaDB/MySQL dengan skema `maison.sql`.
