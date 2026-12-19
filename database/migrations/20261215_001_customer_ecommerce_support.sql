-- Maison customer e-commerce support
-- Target: MariaDB 10.4+ / MySQL 8+, database maison.
-- Preflight is documented in database/README.md. Stop if role id 4 or
-- the name Pelanggan is already assigned to a different role.
-- Existing sales, sale details, payments, carts, cart items, and addresses
-- are intentionally not altered.

SELECT DATABASE() AS selected_database;
SELECT id_role, nama_role
FROM peran
WHERE id_role = 4 OR nama_role = 'Pelanggan';

-- Preserve the existing Admin/Kasir/Owner rows. The primary key and unique
-- role name make this insert idempotent; a conflicting role is not overwritten.
INSERT IGNORE INTO peran (id_role, nama_role, deskripsi)
VALUES (4, 'Pelanggan', 'Melakukan pembelian produk secara online');

-- A sale can have multiple shipments (e.g. split fulfillment). The existing
-- transaksi.status_pesanan remains the order-level status.
CREATE TABLE IF NOT EXISTS pengiriman (
  id_shipment BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  id_sale BIGINT(20) UNSIGNED NOT NULL,
  nama_kurir VARCHAR(80) DEFAULT NULL,
  layanan VARCHAR(80) DEFAULT NULL,
  nomor_resi VARCHAR(100) DEFAULT NULL,
  biaya_pengiriman DECIMAL(12,2) UNSIGNED NOT NULL DEFAULT 0.00,
  status_pengiriman ENUM(
    'pending',
    'processing',
    'shipped',
    'delivered',
    'failed',
    'returned',
    'cancelled'
  ) NOT NULL DEFAULT 'pending',
  shipped_at DATETIME DEFAULT NULL,
  delivered_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_shipment),
  UNIQUE KEY uq_pengiriman_kurir_resi (nama_kurir, nomor_resi),
  KEY idx_pengiriman_sale (id_sale),
  KEY idx_pengiriman_status (status_pengiriman),
  CONSTRAINT fk_pengiriman_transaksi
    FOREIGN KEY (id_sale) REFERENCES transaksi (id_sale)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A payment remains the existing one-per-sale row in pembayaran. This table
-- records one or more external gateway attempts for that logical payment.
CREATE TABLE IF NOT EXISTS transaksi_gateway_pembayaran (
  id_gateway_payment BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  id_payment BIGINT(20) UNSIGNED NOT NULL,
  provider VARCHAR(50) NOT NULL,
  provider_transaction_id VARCHAR(191) DEFAULT NULL,
  idempotency_key VARCHAR(100) DEFAULT NULL,
  nominal DECIMAL(12,2) UNSIGNED NOT NULL,
  mata_uang CHAR(3) NOT NULL DEFAULT 'IDR',
  status_gateway ENUM(
    'initiated',
    'pending',
    'success',
    'failed',
    'expired',
    'refunded'
  ) NOT NULL DEFAULT 'initiated',
  kode_respons_provider VARCHAR(100) DEFAULT NULL,
  expires_at DATETIME DEFAULT NULL,
  paid_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_gateway_payment),
  UNIQUE KEY uq_gateway_provider_reference (provider, provider_transaction_id),
  UNIQUE KEY uq_gateway_provider_idempotency (provider, idempotency_key),
  KEY idx_gateway_payment_status (id_payment, status_gateway),
  CONSTRAINT fk_gateway_tx_payment
    FOREIGN KEY (id_payment) REFERENCES pembayaran (id_payment)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Keep a deduplicated record of provider callbacks without storing raw
-- payloads that may contain personal or sensitive payment data.
CREATE TABLE IF NOT EXISTS event_webhook_pembayaran (
  id_webhook_event BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  provider VARCHAR(50) NOT NULL,
  provider_event_id VARCHAR(191) NOT NULL,
  id_gateway_payment BIGINT(20) UNSIGNED DEFAULT NULL,
  jenis_event VARCHAR(100) NOT NULL,
  status_pemrosesan ENUM('received', 'processed', 'failed') NOT NULL DEFAULT 'received',
  ringkasan_kegagalan VARCHAR(500) DEFAULT NULL,
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id_webhook_event),
  UNIQUE KEY uq_webhook_provider_event (provider, provider_event_id),
  KEY idx_webhook_gateway_payment (id_gateway_payment),
  KEY idx_webhook_processing (status_pemrosesan, received_at),
  CONSTRAINT fk_webhook_gateway_payment
    FOREIGN KEY (id_gateway_payment)
    REFERENCES transaksi_gateway_pembayaran (id_gateway_payment)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- This records future order-status changes. It deliberately does not invent
-- historical transitions for sales that predate this migration.
CREATE TABLE IF NOT EXISTS riwayat_status_pesanan (
  id_status_history BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  id_sale BIGINT(20) UNSIGNED NOT NULL,
  status_sebelumnya VARCHAR(30) DEFAULT NULL,
  status_baru VARCHAR(30) NOT NULL,
  id_user_pengubah INT(10) UNSIGNED DEFAULT NULL,
  catatan VARCHAR(500) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_status_history),
  KEY idx_status_history_sale_time (id_sale, created_at),
  KEY idx_status_history_actor (id_user_pengubah),
  CONSTRAINT fk_status_history_transaksi
    FOREIGN KEY (id_sale) REFERENCES transaksi (id_sale)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_status_history_user
    FOREIGN KEY (id_user_pengubah) REFERENCES pengguna (id_user)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Post-migration checks: role assignment and newly introduced tables.
SELECT id_role, nama_role
FROM peran
WHERE id_role IN (1, 2, 3, 4)
ORDER BY id_role;

SELECT table_name
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_name IN (
    'pengiriman',
    'transaksi_gateway_pembayaran',
    'event_webhook_pembayaran',
    'riwayat_status_pesanan'
  )
ORDER BY table_name;
