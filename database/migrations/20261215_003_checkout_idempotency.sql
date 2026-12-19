-- Idempotency records for customer checkout requests.
-- Apply after 20261215_001_customer_ecommerce_support.sql and
-- 20261215_002_customer_auth.sql. This preserves existing sales and payments.

SELECT DATABASE() AS selected_database;

CREATE TABLE IF NOT EXISTS checkout_idempotensi (
  idempotency_id BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  id_user INT(10) UNSIGNED NOT NULL,
  idempotency_key VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  request_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  id_sale BIGINT(20) UNSIGNED DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (idempotency_id),
  UNIQUE KEY uq_checkout_user_key (id_user, idempotency_key),
  UNIQUE KEY uq_checkout_id_sale (id_sale),
  KEY idx_checkout_created (created_at),
  CONSTRAINT fk_checkout_idempotensi_user
    FOREIGN KEY (id_user) REFERENCES pengguna (id_user)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_checkout_idempotensi_sale
    FOREIGN KEY (id_sale) REFERENCES transaksi (id_sale)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verification: one checkout key per customer and at most one key per sale.
SELECT table_name
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_name = 'checkout_idempotensi';

SELECT
  COUNT(*) AS checkout_keys,
  SUM(id_sale IS NOT NULL) AS completed_checkouts
FROM checkout_idempotensi;
