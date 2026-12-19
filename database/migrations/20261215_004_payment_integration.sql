ALTER TABLE pembayaran
  MODIFY metode_pembayaran ENUM(
    'cash','qris','transfer','debit','virtual_account','ewallet','payment_gateway'
  ) NOT NULL,
  MODIFY status_pembayaran ENUM(
    'pending','success','failed','expired','cancelled','refunded'
  ) NOT NULL DEFAULT 'pending',
  ADD COLUMN provider varchar(30) NULL AFTER jumlah_kembalian,
  ADD COLUMN provider_reference varchar(191) NULL AFTER provider,
  ADD UNIQUE KEY uq_payment_provider_reference (provider, provider_reference);

CREATE TABLE IF NOT EXISTS payment_events (
  id_event bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  provider varchar(30) NOT NULL,
  event_id varchar(100) NOT NULL,
  id_payment bigint UNSIGNED NOT NULL,
  event_status varchar(50) NOT NULL,
  payload text NOT NULL,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_event),
  UNIQUE KEY uq_payment_event (provider, event_id),
  KEY idx_payment_event_payment (id_payment),
  CONSTRAINT fk_payment_events_payment
    FOREIGN KEY (id_payment) REFERENCES pembayaran(id_payment)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
