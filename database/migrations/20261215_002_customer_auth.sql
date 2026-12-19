-- Maison customer authentication fields and persistent express-session store.
-- Apply after the existing maison schema and migration 20261215_001.
-- MariaDB supports the IF [NOT] EXISTS clauses used here.

SELECT DATABASE() AS selected_database;
SELECT id_role, nama_role FROM peran WHERE id_role = 4;

ALTER TABLE pengguna
  ADD COLUMN IF NOT EXISTS email VARCHAR(254) DEFAULT NULL AFTER username,
  ADD COLUMN IF NOT EXISTS no_telepon VARCHAR(20) DEFAULT NULL AFTER email,
  ADD UNIQUE INDEX IF NOT EXISTS uq_pengguna_email (email);

CREATE TABLE IF NOT EXISTS sesi_auth (
  session_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id INT(10) UNSIGNED DEFAULT NULL,
  expires_at BIGINT(20) UNSIGNED NOT NULL,
  session_data MEDIUMTEXT NOT NULL,
  PRIMARY KEY (session_id),
  KEY idx_sesi_auth_user (user_id),
  KEY idx_sesi_auth_expiry (expires_at),
  CONSTRAINT fk_sesi_auth_pengguna
    FOREIGN KEY (user_id) REFERENCES pengguna (id_user)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verification: legacy rows remain valid with nullable email/phone fields.
SELECT
  COUNT(*) AS pengguna_total,
  SUM(email IS NULL) AS pengguna_tanpa_email,
  SUM(no_telepon IS NULL) AS pengguna_tanpa_telepon
FROM pengguna;

SELECT table_name
FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_name = 'sesi_auth';
