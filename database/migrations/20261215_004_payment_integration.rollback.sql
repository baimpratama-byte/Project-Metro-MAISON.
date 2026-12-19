DROP TABLE IF EXISTS payment_events;

ALTER TABLE pembayaran
  DROP INDEX uq_payment_provider_reference,
  DROP COLUMN provider_reference,
  DROP COLUMN provider,
  MODIFY status_pembayaran ENUM('pending','success','failed') NOT NULL DEFAULT 'pending',
  MODIFY metode_pembayaran ENUM('cash','qris','transfer','debit') NOT NULL;
