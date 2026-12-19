# Database Maison

## Schema yang diaudit

Database tetap bernama `maison`. Dump baseline `maison.sql` menggunakan MariaDB
10.4.32. Nama tabel aktual menggunakan bahasa Indonesia: `pengguna`, `peran`,
`produk`, `kategori`, `varian_produk`, `transaksi`, `detail_transaksi`,
`pembayaran`, `keranjang`, `detail_keranjang`, dan `alamat_pelanggan`.

Keranjang, item keranjang, dan alamat pelanggan **sudah tersedia** pada schema
baseline; migration tidak membuat ulang atau mengubah tabel tersebut. Detail
transaksi sudah menyimpan `id_variant`, `jumlah`, `harga_satuan`, dan `subtotal`.
`transaksi.id_address` beserta snapshot penerima/alamat dan status pesanan juga
sudah tersedia.

## Migration dukungan e-commerce pelanggan

[`migrations/20261215_001_customer_ecommerce_support.sql`](./migrations/20261215_001_customer_ecommerce_support.sql)
menambahkan role Pelanggan tanpa menimpa role yang memiliki ID atau nama sama
(preflight wajib memastikan konflik tidak ada), lalu menambah tabel yang belum
terwakili:

- `pengiriman`: kurir, resi, biaya, dan status per paket; satu transaksi dapat
  memiliki beberapa paket. `transaksi.status_pesanan` tetap menjadi status order.
- `transaksi_gateway_pembayaran`: satu atau beberapa percobaan gateway untuk
  baris pembayaran yang sudah ada.
- `event_webhook_pembayaran`: deduplikasi event provider dan status pemrosesan;
  payload mentah tidak disimpan.
- `riwayat_status_pesanan`: perubahan status order setelah migration. Riwayat
  transisi sebelum migration tidak direka ulang.

### Sebelum menjalankan

1. Pastikan koneksi memilih database `maison`, bukan schema lain.
2. Ambil backup dan uji restore di lingkungan staging. DDL MariaDB dapat
   melakukan implicit commit; migration ini bukan satu transaksi atomik.
3. Jalankan pemeriksaan berikut. **Jangan lanjutkan** jika salah satu nilai
   ketersediaan bernilai `0`, atau ID 4 terikat ke role selain Pelanggan.

```sql
SELECT DATABASE() AS selected_database;

SELECT
  NOT EXISTS (
    SELECT 1 FROM peran WHERE id_role = 4 AND nama_role <> 'Pelanggan'
  ) AS role_id_4_available,
  NOT EXISTS (
    SELECT 1 FROM peran WHERE nama_role = 'Pelanggan' AND id_role <> 4
  ) AS customer_role_name_available;

SELECT table_name
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_name IN (
    'pengguna', 'peran', 'transaksi', 'pembayaran',
    'keranjang', 'detail_keranjang', 'alamat_pelanggan'
  );
```

Pastikan kedua nilai role bernilai `1`, database yang aktif adalah `maison`, dan
semua tabel existing yang diperlukan ditemukan. Migration sengaja tidak
memindahkan atau mengubah `transaksi.id_user` lama. Untuk order online baru,
backend harus memastikan `transaksi.id_user` adalah pengguna dengan role
Pelanggan; foreign key yang tersedia hanya menjamin pengguna tersebut ada.

### Menjalankan dan memverifikasi

Jalankan migration dari root repository menggunakan klien MySQL/MariaDB setelah
backup dan preflight berhasil:

```text
mysql maison < database/migrations/20261215_001_customer_ecommerce_support.sql
```

Verifikasi role 1–4, tabel baru, foreign key, dan bentuk tabel dengan
`SHOW CREATE TABLE`. `CREATE TABLE IF NOT EXISTS` aman untuk pengulangan, tetapi
tidak memperbaiki tabel lama yang kebetulan memiliki nama sama dengan struktur
berbeda; bandingkan skemanya sebelum menjalankan ulang.

Migration tidak mengubah baris transaksi, detail transaksi, pembayaran, stok,
cart, atau alamat yang sudah ada. Foreign key baru menggunakan `RESTRICT` untuk
transaksi/pembayaran agar record historis tidak terhapus melalui penghapusan
induk; event webhook memakai `SET NULL` agar catatan event tetap tersimpan.

### ERD relasi setelah migration

```mermaid
erDiagram
  peran ||--o{ pengguna : memiliki
  pengguna ||--o{ alamat_pelanggan : menyimpan
  pengguna ||--o| keranjang : memiliki
  keranjang ||--o{ detail_keranjang : berisi
  kategori ||--o{ produk : mengelompokkan
  produk ||--o{ varian_produk : memiliki
  varian_produk ||--o{ detail_keranjang : dipilih
  pengguna ||--o{ transaksi : melakukan
  alamat_pelanggan o|--o{ transaksi : alamat_snapshot
  transaksi ||--o{ detail_transaksi : berisi
  varian_produk ||--o{ detail_transaksi : dijual
  transaksi ||--o| pembayaran : dibayar
  transaksi ||--o{ pengiriman : dikirim
  pembayaran ||--o{ transaksi_gateway_pembayaran : attempts
  transaksi_gateway_pembayaran o|--o{ event_webhook_pembayaran : records
  transaksi ||--o{ riwayat_status_pesanan : status
  pengguna o|--o{ riwayat_status_pesanan : mengubah
  pengguna ||--o{ checkout_idempotensi : request
  transaksi o|--o| checkout_idempotensi : idempotent
```

`transaksi.id_user` tetap mengacu ke `pengguna`, tetapi FK tidak dapat
membedakan pelanggan dari kasir. Backend wajib memvalidasi role Pelanggan untuk
order online baru. Jangan mengubah owner `id_user` pada transaksi lama. Untuk
stok, `varian_produk.stok` tetap menjadi saldo yang ada; checkout harus
mengunci/memperbarui saldo secara atomik dalam transaksi database bersama detail
penjualan. Migration ini tidak menambah ledger stok karena belum ada kebutuhan
audit trail atau alur stock movement yang ditetapkan.

### Rollback

[`migrations/20261215_001_customer_ecommerce_support_rollback.sql`](./migrations/20261215_001_customer_ecommerce_support_rollback.sql)
menghapus empat tabel baru dan **menghapus data yang tersimpan di dalamnya**.
Tinjau jumlah baris, pastikan tidak ada ketergantungan aplikasi, dan buat backup
sebelum menjalankannya. Rollback tidak menghapus role Pelanggan karena role ID 4
mungkin sudah ada sebelum migration atau sudah dipakai akun pelanggan.

## Batas validasi

File SQL baseline adalah snapshot, bukan bukti schema live. Sebelum migration
diterapkan, verifikasi lagi terhadap database `maison` yang aktif dan uji
restore/rollback pada salinan database. Migration ini hanya menyiapkan struktur
database; tidak membuat endpoint atau mengubah UI.

## Migration autentikasi pelanggan

Setelah migration dukungan e-commerce di atas, jalankan
[`migrations/20261215_002_customer_auth.sql`](./migrations/20261215_002_customer_auth.sql).
Migration ini menambahkan `pengguna.email` (nullable dan unik) serta
`pengguna.no_telepon` (nullable), agar akun staf dan pelanggan lama tetap valid.
Email pelanggan lama tidak diisi otomatis. Tabel `sesi_auth` menyimpan session
Express di MySQL sehingga session tidak hilang saat proses Node restart.

Urutan pada schema baru:

1. Import `database/maison.sql`.
2. Jalankan `20261215_001_customer_ecommerce_support.sql`.
3. Jalankan `20261215_002_customer_auth.sql`.
4. Jalankan `20261215_003_checkout_idempotency.sql`.
5. Verifikasi kolom, unique index email, foreign key `sesi_auth.user_id`, serta
   tabel idempotensi checkout.

Untuk DB yang sudah punya tabel/kolom dengan nama tersebut, periksa `SHOW CREATE
TABLE` terlebih dahulu. `IF NOT EXISTS` tidak mengubah struktur lama yang
berbeda. Rollback
[`migrations/20261215_002_customer_auth_rollback.sql`](./migrations/20261215_002_customer_auth_rollback.sql)
akan menghapus session aktif dan nilai email/telepon yang telah dikumpulkan;
jalankan hanya setelah backup dan persetujuan kehilangan data tersebut.

## Checkout dan reservasi stok

[`migrations/20261215_003_checkout_idempotency.sql`](./migrations/20261215_003_checkout_idempotency.sql)
menambahkan `checkout_idempotensi` untuk menyimpan key dan fingerprint request
per pelanggan, serta relasi ke transaksi yang dibuat. Ini mencegah retry jaringan
membuat pesanan/stok ganda. Migration tidak mengubah tabel transaksi, detail,
pembayaran, stok, atau data lama. Terapkan setelah migration 001 (riwayat status)
dan 002 (session pelanggan).

Checkout menggunakan kolom transaksi yang sudah ada untuk snapshot penerima,
alamat, subtotal, diskon, total, status, item varian, kuantitas, harga satuan,
dan subtotal per item. Kebijakan saat ini adalah diskon dan biaya kirim `0.00`
karena belum ada tabel/rule kupon atau kalkulasi ongkir; nilai tersebut tidak
diterima dari request. Pembayaran dibuat `pending`, bukan sukses.

Stok dikurangi saat pesanan pending dibuat (reservasi). Jika pelanggan
membatalkan sebelum pembayaran, backend mengembalikan stok dan mengubah status
pesanan/pembayaran dalam satu transaksi. Integrasi webhook/expiry kelak harus
memanggil mekanisme pelepasan yang sama dan tidak mengurangi stok lagi. Jangan
hapus `checkout_idempotensi` pada production tanpa menerima risiko key lama
dapat dipakai ulang.

Rollback manual tersedia di
[`migrations/20261215_003_checkout_idempotency.rollback.sql`](./migrations/20261215_003_checkout_idempotency.rollback.sql).
Rollback ini menghapus histori idempotensi (bukan transaksi), sehingga dapat
mengizinkan retry lama membuat pesanan baru. Backup dan tinjau isi tabel sebelum
menjalankannya; lakukan rollback 003 sebelum rollback migration yang menjadi
prasyaratnya. Tidak ada migration yang dijalankan otomatis oleh aplikasi.