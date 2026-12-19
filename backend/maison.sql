-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 10, 2026 at 04:30 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `maison`
--

-- --------------------------------------------------------

--
-- Table structure for table `alamat_pelanggan`
--

CREATE TABLE `alamat_pelanggan` (
  `id_address` bigint(20) UNSIGNED NOT NULL,
  `id_user` int(10) UNSIGNED NOT NULL,
  `nama_penerima` varchar(100) NOT NULL,
  `no_telepon` varchar(20) NOT NULL,
  `alamat_lengkap` text NOT NULL,
  `provinsi` varchar(100) NOT NULL,
  `kota` varchar(100) NOT NULL,
  `kecamatan` varchar(100) NOT NULL,
  `kode_pos` varchar(10) NOT NULL,
  `catatan` text DEFAULT NULL,
  `is_default` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `detail_keranjang`
--

CREATE TABLE `detail_keranjang` (
  `id_cart_item` bigint(20) UNSIGNED NOT NULL,
  `id_cart` bigint(20) UNSIGNED NOT NULL,
  `id_variant` int(10) UNSIGNED NOT NULL,
  `jumlah` int(10) UNSIGNED NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `detail_transaksi`
--

CREATE TABLE `detail_transaksi` (
  `id_detail` bigint(20) UNSIGNED NOT NULL,
  `id_sale` bigint(20) UNSIGNED NOT NULL,
  `id_variant` int(10) UNSIGNED NOT NULL,
  `jumlah` int(10) UNSIGNED NOT NULL,
  `harga_satuan` decimal(12,2) UNSIGNED NOT NULL,
  `subtotal` decimal(12,2) UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `kategori`
--

CREATE TABLE `kategori` (
  `id_category` int(10) UNSIGNED NOT NULL,
  `nama_kategori` varchar(50) NOT NULL,
  `deskripsi` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `kategori`
--

INSERT INTO `kategori` (`id_category`, `nama_kategori`, `deskripsi`, `created_at`) VALUES
(1, 'Dessert', 'Aneka makanan penutup', '2026-12-05 00:40:31'),
(2, 'Coffee', 'Aneka minuman kopi', '2026-12-05 00:40:31'),
(3, 'Non-Coffee', 'Aneka minuman non kopi', '2026-12-05 00:40:31'),
(4, 'Pastry', 'Aneka roti dan pastry', '2026-12-05 00:40:31');

-- --------------------------------------------------------

--
-- Table structure for table `keranjang`
--

CREATE TABLE `keranjang` (
  `id_cart` bigint(20) UNSIGNED NOT NULL,
  `id_user` int(10) UNSIGNED NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `pembayaran`
--

CREATE TABLE `pembayaran` (
  `id_payment` bigint(20) UNSIGNED NOT NULL,
  `id_sale` bigint(20) UNSIGNED NOT NULL,
  `metode_pembayaran` enum('cash','qris','transfer','debit') NOT NULL,
  `jumlah_bayar` decimal(12,2) UNSIGNED NOT NULL,
  `jumlah_kembalian` decimal(12,2) UNSIGNED NOT NULL DEFAULT 0.00,
  `status_pembayaran` enum('pending','success','failed') NOT NULL DEFAULT 'pending',
  `tanggal_pembayaran` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `pengguna`
--

CREATE TABLE `pengguna` (
  `id_user` int(10) UNSIGNED NOT NULL,
  `id_role` tinyint(3) UNSIGNED NOT NULL,
  `nama_lengkap` varchar(100) NOT NULL,
  `username` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `status_aktif` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `pengguna`
--

INSERT INTO `pengguna` (`id_user`, `id_role`, `nama_lengkap`, `username`, `password`, `status_aktif`, `created_at`, `updated_at`) VALUES
(2, 1, 'Admin Maison', 'admin', 'b93c051d814ad34a4ad7f4fb4453d0d6:06a80cbfe64df79664a6b00a686f81eb2ff9162559e6ffa62fe78fdea57cc57a1225644dd6b0544c64e81d19f6054348556a0b66961e21135ec8a07c3726b006', 1, '2026-12-05 09:34:05', '2026-12-05 09:34:05'),
(3, 2, 'Baim Kasir', 'baim1234', '2344a56d14e3e51cb49eed9319797213:a0d4c382814e37a7b4219898cddf1c3e2ba67189ab65507b1cc084f1804605f093eaf5d187947e0c0c5af093b7de568229f35f900fbe4121a6725ea4628b384d', 1, '2026-12-05 09:58:57', '2026-12-05 09:58:57');

-- --------------------------------------------------------

--
-- Table structure for table `peran`
--

CREATE TABLE `peran` (
  `id_role` tinyint(3) UNSIGNED NOT NULL,
  `nama_role` varchar(30) NOT NULL,
  `deskripsi` varchar(150) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `peran`
--

INSERT INTO `peran` (`id_role`, `nama_role`, `deskripsi`) VALUES
(1, 'Admin', 'Mengelola seluruh data aplikasi'),
(2, 'Kasir', 'Mengelola transaksi penjualan'),
(3, 'Owner', 'Melihat laporan dan informasi toko'),
(4, 'Pelanggan', 'Melakukan pembelian produk secara online');

-- --------------------------------------------------------

--
-- Table structure for table `produk`
--

CREATE TABLE `produk` (
  `id_product` int(10) UNSIGNED NOT NULL,
  `id_category` int(10) UNSIGNED NOT NULL,
  `nama_produk` varchar(100) NOT NULL,
  `deskripsi` text DEFAULT NULL,
  `gambar` varchar(255) DEFAULT NULL,
  `status_produk` enum('active','inactive') NOT NULL DEFAULT 'active',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `produk`
--

INSERT INTO `produk` (`id_product`, `id_category`, `nama_produk`, `deskripsi`, `gambar`, `status_produk`, `created_at`, `updated_at`) VALUES
(1, 2, 'Caffe Latte', 'Espresso berpadu dengan susu steamed yang lembut.', NULL, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(2, 2, 'Cappuccino', 'Espresso dengan susu panas dan lapisan busa susu tebal.', NULL, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(3, 2, 'Es Kopi Susu Gula Aren', 'Kopi susu dingin dengan manis legit gula aren.', NULL, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(4, 2, 'Caramel Macchiato', 'Espresso dengan susu dan saus karamel.', NULL, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(5, 2, 'Americano', 'Espresso dengan tambahan air panas.', NULL, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(6, 3, 'Matcha Latte', 'Bubuk matcha pilihan yang dipadukan dengan susu.', NULL, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(7, 3, 'Choco Hazelnut', 'Minuman cokelat dengan aroma kacang hazelnut yang gurih.', NULL, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(8, 3, 'Red Velvet Latte', 'Perpaduan rasa red velvet creamy dengan susu.', NULL, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(9, 3, 'Lychee Tea', 'Teh segar dengan rasa dan buah leci.', NULL, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(10, 3, 'Taro Milk', 'Susu creamy dengan rasa talas ungu.', NULL, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(11, 1, 'Tiramisu Cup', 'Dessert tiramisu lembut disajikan dalam cup.', NULL, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(12, 4, 'Croissant Almond', 'Pastry croissant renyah dengan taburan irisan almond.', NULL, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(13, 1, 'Pudding Karamel', 'Puding lembut dengan siraman saus karamel manis.', NULL, 'active', '2026-12-09 13:35:53', '2026-12-09 13:35:53'),
(14, 1, 'Cheesecake Berry', 'Cheesecake creamy dengan topping saus dan buah beri segar.', NULL, 'active', '2026-12-09 13:35:53', '2026-12-09 13:35:53'),
(15, 1, 'Choco Lava Cake', 'Kue cokelat hangat dengan lelehan cokelat di bagian tengah.', NULL, 'active', '2026-12-09 13:35:53', '2026-12-09 13:35:53');

-- --------------------------------------------------------

--
-- Table structure for table `transaksi`
--

CREATE TABLE `transaksi` (
  `id_sale` bigint(20) UNSIGNED NOT NULL,
  `kode_transaksi` varchar(30) NOT NULL,
  `id_user` int(10) UNSIGNED NOT NULL,
  `id_address` bigint(20) UNSIGNED DEFAULT NULL,
  `nama_penerima` varchar(100) DEFAULT NULL,
  `no_telepon` varchar(20) DEFAULT NULL,
  `alamat_pengiriman` text DEFAULT NULL,
  `catatan_pesanan` text DEFAULT NULL,
  `tanggal_transaksi` datetime NOT NULL DEFAULT current_timestamp(),
  `subtotal` decimal(12,2) UNSIGNED NOT NULL DEFAULT 0.00,
  `diskon` decimal(12,2) UNSIGNED NOT NULL DEFAULT 0.00,
  `total_harga` decimal(12,2) UNSIGNED NOT NULL DEFAULT 0.00,
  `status_transaksi` enum('pending','paid','cancelled') NOT NULL DEFAULT 'pending',
  `status_pesanan` enum('pending','processing','shipped','delivered','cancelled') NOT NULL DEFAULT 'pending',
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `varian_produk`
--

CREATE TABLE `varian_produk` (
  `id_variant` int(10) UNSIGNED NOT NULL,
  `id_product` int(10) UNSIGNED NOT NULL,
  `nama_varian` varchar(50) NOT NULL,
  `sku` varchar(50) NOT NULL,
  `harga` decimal(12,2) UNSIGNED NOT NULL,
  `stok` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `status_varian` enum('active','inactive') NOT NULL DEFAULT 'active',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `varian_produk`
--

INSERT INTO `varian_produk` (`id_variant`, `id_product`, `nama_varian`, `sku`, `harga`, `stok`, `status_varian`, `created_at`, `updated_at`) VALUES
(1, 1, 'Regular', 'COF-LAT-REG', 28000.00, 50, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(2, 2, 'Regular', 'COF-CAP-REG', 28000.00, 50, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(3, 3, 'Regular', 'COF-KGA-REG', 25000.00, 50, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(4, 4, 'Regular', 'COF-CRM-REG', 32000.00, 50, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(5, 5, 'Regular', 'COF-AMR-REG', 22000.00, 50, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(6, 6, 'Regular', 'NCF-MTC-REG', 30000.00, 50, 'active', '2026-12-09 13:31:12', '2026-12-09 13:31:12'),
(7, 7, 'Regular', 'NCF-CHZ-REG', 30000.00, 50, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(8, 8, 'Regular', 'NCF-RVL-REG', 29000.00, 50, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(9, 9, 'Regular', 'NCF-LYC-REG', 24000.00, 50, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(10, 10, 'Regular', 'NCF-TAR-REG', 28000.00, 50, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(11, 11, 'Regular', 'DST-TIR-REG', 35000.00, 50, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(12, 12, 'Regular', 'PST-ALM-REG', 30000.00, 50, 'active', '2026-12-09 13:34:41', '2026-12-09 13:34:41'),
(13, 13, 'Regular', 'DST-PDK-REG', 22000.00, 50, 'active', '2026-12-09 13:35:53', '2026-12-09 13:35:53'),
(14, 14, 'Regular', 'DST-CCB-REG', 38000.00, 50, 'active', '2026-12-09 13:35:53', '2026-12-09 13:35:53'),
(15, 15, 'Regular', 'DST-CLC-REG', 36000.00, 0, 'active', '2026-12-09 13:35:53', '2026-12-09 13:35:53');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `alamat_pelanggan`
--
ALTER TABLE `alamat_pelanggan`
  ADD PRIMARY KEY (`id_address`),
  ADD KEY `idx_customer_address_user` (`id_user`);

--
-- Indexes for table `detail_keranjang`
--
ALTER TABLE `detail_keranjang`
  ADD PRIMARY KEY (`id_cart_item`),
  ADD UNIQUE KEY `uq_cart_variant` (`id_cart`,`id_variant`),
  ADD KEY `fk_cart_items_variants` (`id_variant`);

--
-- Indexes for table `detail_transaksi`
--
ALTER TABLE `detail_transaksi`
  ADD PRIMARY KEY (`id_detail`),
  ADD KEY `fk_details_variants` (`id_variant`),
  ADD KEY `idx_detail_sale` (`id_sale`);

--
-- Indexes for table `kategori`
--
ALTER TABLE `kategori`
  ADD PRIMARY KEY (`id_category`),
  ADD UNIQUE KEY `nama_kategori` (`nama_kategori`);

--
-- Indexes for table `keranjang`
--
ALTER TABLE `keranjang`
  ADD PRIMARY KEY (`id_cart`),
  ADD UNIQUE KEY `uq_cart_user` (`id_user`);

--
-- Indexes for table `pembayaran`
--
ALTER TABLE `pembayaran`
  ADD PRIMARY KEY (`id_payment`),
  ADD UNIQUE KEY `id_sale` (`id_sale`);

--
-- Indexes for table `pengguna`
--
ALTER TABLE `pengguna`
  ADD PRIMARY KEY (`id_user`),
  ADD UNIQUE KEY `username` (`username`),
  ADD KEY `fk_users_roles` (`id_role`);

--
-- Indexes for table `peran`
--
ALTER TABLE `peran`
  ADD PRIMARY KEY (`id_role`),
  ADD UNIQUE KEY `nama_role` (`nama_role`);

--
-- Indexes for table `produk`
--
ALTER TABLE `produk`
  ADD PRIMARY KEY (`id_product`),
  ADD KEY `fk_products_categories` (`id_category`);

--
-- Indexes for table `transaksi`
--
ALTER TABLE `transaksi`
  ADD PRIMARY KEY (`id_sale`),
  ADD UNIQUE KEY `kode_transaksi` (`kode_transaksi`),
  ADD KEY `fk_sales_users` (`id_user`),
  ADD KEY `idx_sales_tanggal` (`tanggal_transaksi`),
  ADD KEY `idx_sales_status` (`status_transaksi`),
  ADD KEY `idx_sales_address` (`id_address`);

--
-- Indexes for table `varian_produk`
--
ALTER TABLE `varian_produk`
  ADD PRIMARY KEY (`id_variant`),
  ADD UNIQUE KEY `sku` (`sku`),
  ADD UNIQUE KEY `uq_product_variant` (`id_product`,`nama_varian`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `alamat_pelanggan`
--
ALTER TABLE `alamat_pelanggan`
  MODIFY `id_address` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `detail_keranjang`
--
ALTER TABLE `detail_keranjang`
  MODIFY `id_cart_item` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `detail_transaksi`
--
ALTER TABLE `detail_transaksi`
  MODIFY `id_detail` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `kategori`
--
ALTER TABLE `kategori`
  MODIFY `id_category` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `keranjang`
--
ALTER TABLE `keranjang`
  MODIFY `id_cart` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `pembayaran`
--
ALTER TABLE `pembayaran`
  MODIFY `id_payment` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `pengguna`
--
ALTER TABLE `pengguna`
  MODIFY `id_user` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `peran`
--
ALTER TABLE `peran`
  MODIFY `id_role` tinyint(3) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `produk`
--
ALTER TABLE `produk`
  MODIFY `id_product` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=16;

--
-- AUTO_INCREMENT for table `transaksi`
--
ALTER TABLE `transaksi`
  MODIFY `id_sale` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `varian_produk`
--
ALTER TABLE `varian_produk`
  MODIFY `id_variant` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=16;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `alamat_pelanggan`
--
ALTER TABLE `alamat_pelanggan`
  ADD CONSTRAINT `fk_customer_addresses_users` FOREIGN KEY (`id_user`) REFERENCES `pengguna` (`id_user`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `detail_keranjang`
--
ALTER TABLE `detail_keranjang`
  ADD CONSTRAINT `fk_cart_items_carts` FOREIGN KEY (`id_cart`) REFERENCES `keranjang` (`id_cart`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_cart_items_variants` FOREIGN KEY (`id_variant`) REFERENCES `varian_produk` (`id_variant`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `detail_transaksi`
--
ALTER TABLE `detail_transaksi`
  ADD CONSTRAINT `fk_details_sales` FOREIGN KEY (`id_sale`) REFERENCES `transaksi` (`id_sale`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_details_variants` FOREIGN KEY (`id_variant`) REFERENCES `varian_produk` (`id_variant`) ON UPDATE CASCADE;

--
-- Constraints for table `keranjang`
--
ALTER TABLE `keranjang`
  ADD CONSTRAINT `fk_carts_users` FOREIGN KEY (`id_user`) REFERENCES `pengguna` (`id_user`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `pembayaran`
--
ALTER TABLE `pembayaran`
  ADD CONSTRAINT `fk_payments_sales` FOREIGN KEY (`id_sale`) REFERENCES `transaksi` (`id_sale`) ON UPDATE CASCADE;

--
-- Constraints for table `pengguna`
--
ALTER TABLE `pengguna`
  ADD CONSTRAINT `fk_users_roles` FOREIGN KEY (`id_role`) REFERENCES `peran` (`id_role`) ON UPDATE CASCADE;

--
-- Constraints for table `produk`
--
ALTER TABLE `produk`
  ADD CONSTRAINT `fk_products_categories` FOREIGN KEY (`id_category`) REFERENCES `kategori` (`id_category`) ON UPDATE CASCADE;

--
-- Constraints for table `transaksi`
--
ALTER TABLE `transaksi`
  ADD CONSTRAINT `fk_sales_addresses` FOREIGN KEY (`id_address`) REFERENCES `alamat_pelanggan` (`id_address`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_sales_users` FOREIGN KEY (`id_user`) REFERENCES `pengguna` (`id_user`) ON UPDATE CASCADE;

--
-- Constraints for table `varian_produk`
--
ALTER TABLE `varian_produk`
  ADD CONSTRAINT `fk_variants_products` FOREIGN KEY (`id_product`) REFERENCES `produk` (`id_product`) ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
