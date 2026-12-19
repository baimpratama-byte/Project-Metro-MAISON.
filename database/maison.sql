-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 19, 2026 at 03:40 PM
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

--
-- Dumping data for table `alamat_pelanggan`
--

INSERT INTO `alamat_pelanggan` (`id_address`, `id_user`, `nama_penerima`, `no_telepon`, `alamat_lengkap`, `provinsi`, `kota`, `kecamatan`, `kode_pos`, `catatan`, `is_default`, `created_at`, `updated_at`) VALUES
(1, 5, 'Baim Testing', '+6281525757088', 'jl parak gadang', 'Sumatera Barat', 'padang', 'padang timur', '25127', NULL, 1, '2026-12-19 19:41:27', '2026-12-19 19:41:27'),
(2, 11, 'baim', '+6281525757088', 'jl parak gadang', 'Sumatera Barat', 'padang', 'padang timur', '25127', 'kopi', 1, '2026-12-19 20:51:39', '2026-12-19 20:51:39');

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

--
-- Dumping data for table `detail_transaksi`
--

INSERT INTO `detail_transaksi` (`id_detail`, `id_sale`, `id_variant`, `jumlah`, `harga_satuan`, `subtotal`) VALUES
(1, 1, 12, 1, 30000.00, 30000.00),
(2, 2, 12, 2, 30000.00, 60000.00),
(3, 3, 13, 2, 22000.00, 44000.00),
(4, 4, 12, 10, 30000.00, 300000.00);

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

--
-- Dumping data for table `keranjang`
--

INSERT INTO `keranjang` (`id_cart`, `id_user`, `created_at`, `updated_at`) VALUES
(1, 5, '2026-12-19 19:40:29', '2026-12-19 19:40:29'),
(5, 11, '2026-12-19 20:50:55', '2026-12-19 20:50:55');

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

--
-- Dumping data for table `pembayaran`
--

INSERT INTO `pembayaran` (`id_payment`, `id_sale`, `metode_pembayaran`, `jumlah_bayar`, `jumlah_kembalian`, `status_pembayaran`, `tanggal_pembayaran`) VALUES
(1, 1, 'cash', 30000.00, 0.00, 'pending', '2026-12-19 19:41:37'),
(2, 2, 'qris', 60000.00, 0.00, 'pending', '2026-12-19 19:59:37'),
(3, 3, 'debit', 44000.00, 0.00, 'pending', '2026-12-19 20:37:46'),
(4, 4, 'debit', 300000.00, 0.00, 'pending', '2026-12-19 20:52:11');

-- --------------------------------------------------------

--
-- Table structure for table `pengguna`
--

CREATE TABLE `pengguna` (
  `id_user` int(10) UNSIGNED NOT NULL,
  `id_role` tinyint(3) UNSIGNED NOT NULL,
  `nama_lengkap` varchar(100) NOT NULL,
  `username` varchar(50) NOT NULL,
  `email` varchar(100) DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `status_aktif` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `pengguna`
--

INSERT INTO `pengguna` (`id_user`, `id_role`, `nama_lengkap`, `username`, `email`, `password`, `status_aktif`, `created_at`, `updated_at`) VALUES
(1, 1, 'ADMIN', 'admin', 'admin123@gmail.comm', '$2a$12$WkQpV5BL5KEIrBfwwjrvY.JG9xCnqU8ju.MzMa9eFu1VmRobXjDsy', 1, '2026-12-19 19:44:07', '2026-12-19 19:44:07'),
(4, 4, 'BaimBaim', 'baimbaim', 'baimbaim@gmail.com', 'be853a1847e5d01b274b804e299a3316:45f0fdf456a7dbbc25a8b18bf92fc3fc8828cf934826440c4b39ac46c7308837b50b818b4123d87336f81b269803052b0e824bc77a549f48dca7c8e4fbc64331', 1, '2026-12-17 10:45:36', '2026-12-19 19:13:37'),
(5, 4, 'Baim TESTING', 'baimtesting', NULL, '88e734cb36c244edae6ebaf8cdfda95a:39e6d4e76128f9b8e20bd6c3503b55a574d1fadbfd65c4c02850adfdc521ecd121a06565e80b887751337ec717413f3f885faa96cfa12f4f74e66a24130a39d3', 1, '2026-12-19 19:38:40', '2026-12-19 19:38:40'),
(6, 1, 'Admin Maison Demo', 'maison.admin', NULL, 'a78a7c6b01ab13ee6c2c87cf8e9925e5:c78f69718c06d78b79ef6caee0d3d1c1755151d113b66f58b68cd54e9ebfb6e15bfa686e0f63e8e7a595c6dd10868b299ea36b7a3f23c1abd0f505a20be951dd', 1, '2026-12-19 19:48:16', '2026-12-19 19:48:16'),
(7, 2, 'Kasir Maison Demo', 'maison.kasir', NULL, '9c8e707784f41b1a3519006db148d52b:476fca1a03e9b31e1eb4e4708689d44b31d23d7742b48dddeba06fa000c4d2a3a942b93464b0a4aeeca04fd570610ec84422f554b6d21c60a717d330c1dfe7d7', 1, '2026-12-19 19:48:16', '2026-12-19 19:48:16'),
(8, 3, 'Owner Maison Demo', 'maison.owner', NULL, '66dc492fe35038703c71f8c3e619214a:646c1b021e3f0d8c9621e1c43c6aed298379e6ef2fc65e28d43976e8670324b62be51ca283b29c8a0822cbde2cb4cd9ae77fee2e10e739007bf2879ef524ae09', 1, '2026-12-19 19:48:16', '2026-12-19 19:48:16'),
(9, 4, 'Pelanggan Maison Demo', 'maison.pelanggan', NULL, '6f1024edb4823aedf734906c0e46dc8f:0a5a053a4ebfb4883c828d631a09e959fb8acf761691ca6655dc8946eb8a108f0bad22271ad1e4205f15cc0778f5b0d5300fcff1270082911d68999d95a0d19c', 1, '2026-12-19 19:48:16', '2026-12-19 19:48:16'),
(10, 4, '@gmail.com', '12345678@gmail.com', NULL, '57197cabaab53e46cb8a955691be000d:27299af89f79b8c1bce41aa624c373fee3bf4ae51f523d263cca74a53697a95592c3c1d29c364ae2178393b22a6e48d63d156b1560e6779f3cad7ea47f24f55b', 1, '2026-12-19 20:33:15', '2026-12-19 20:33:15'),
(11, 4, 'Baim Pratama', 'baim@gmail.com', NULL, '5cfaf442ea3027833997e87ba0fb0b44:ab71066926616e057830adf0ae37a1da3435e1404d16733941c072be66dbc22590941192c0f519f8e15b1d2d27fdc717ff60d1c9a559589e3da21bca1a6f49fe', 1, '2026-12-19 20:50:27', '2026-12-19 20:50:27');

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

--
-- Dumping data for table `transaksi`
--

INSERT INTO `transaksi` (`id_sale`, `kode_transaksi`, `id_user`, `id_address`, `nama_penerima`, `no_telepon`, `alamat_pengiriman`, `catatan_pesanan`, `tanggal_transaksi`, `subtotal`, `diskon`, `total_harga`, `status_transaksi`, `status_pesanan`, `created_at`) VALUES
(1, 'MMXUEP3A1D7E2FD3CA2D1852B', 5, 1, 'Baim Testing', '+6281525757088', 'jl parak gadang\npadang timur, padang\nSumatera Barat 25127', NULL, '2026-12-19 19:41:37', 30000.00, 0.00, 30000.00, 'pending', 'delivered', '2026-12-19 19:41:37'),
(2, 'MMXUFC8IF3F171D203E54049C', 5, 1, 'Baim Testing', '+6281525757088', 'jl parak gadang\npadang timur, padang\nSumatera Barat 25127', NULL, '2026-12-19 19:59:37', 60000.00, 0.00, 60000.00, 'pending', 'pending', '2026-12-19 19:59:37'),
(3, 'MMXUGPAXRDE769741FC14B54E', 5, 1, 'Baim Testing', '+6281525757088', 'jl parak gadang\npadang timur, padang\nSumatera Barat 25127', NULL, '2026-12-19 20:37:46', 44000.00, 0.00, 44000.00, 'pending', 'pending', '2026-12-19 20:37:46'),
(4, 'MMXUH7TT2335790306DFFFCF4', 11, 2, 'baim', '+6281525757088', 'jl parak gadang\npadang timur, padang\nSumatera Barat 25127', 'gula kopi\nCatatan alamat: kopi', '2026-12-19 20:52:11', 300000.00, 0.00, 300000.00, 'pending', 'pending', '2026-12-19 20:52:11');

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
(12, 12, 'Regular', 'PST-ALM-REG', 30000.00, 37, 'active', '2026-12-09 13:34:41', '2026-12-19 20:52:11'),
(13, 13, 'Regular', 'DST-PDK-REG', 22000.00, 48, 'active', '2026-12-09 13:35:53', '2026-12-19 20:37:46'),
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
  ADD UNIQUE KEY `uq_pengguna_email` (`email`),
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
  MODIFY `id_address` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `detail_keranjang`
--
ALTER TABLE `detail_keranjang`
  MODIFY `id_cart_item` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `detail_transaksi`
--
ALTER TABLE `detail_transaksi`
  MODIFY `id_detail` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `kategori`
--
ALTER TABLE `kategori`
  MODIFY `id_category` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `keranjang`
--
ALTER TABLE `keranjang`
  MODIFY `id_cart` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `pembayaran`
--
ALTER TABLE `pembayaran`
  MODIFY `id_payment` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `pengguna`
--
ALTER TABLE `pengguna`
  MODIFY `id_user` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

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
  MODIFY `id_sale` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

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
