-- Rollback for 20261215_001_customer_ecommerce_support.sql
-- WARNING: dropping these tables permanently removes shipment, gateway,
-- webhook, and status-history records created after the migration.
-- Back up and inspect row counts first. Do not remove role id 4: it may have
-- existed before this migration and may already be referenced by pengguna.

SELECT
  (SELECT COUNT(*) FROM pengiriman) AS shipments_to_remove,
  (SELECT COUNT(*) FROM event_webhook_pembayaran) AS webhook_events_to_remove,
  (SELECT COUNT(*) FROM transaksi_gateway_pembayaran) AS gateway_transactions_to_remove,
  (SELECT COUNT(*) FROM riwayat_status_pesanan) AS status_history_rows_to_remove;

-- Execute the DROP statements only after explicitly approving data loss.
DROP TABLE IF EXISTS riwayat_status_pesanan;
DROP TABLE IF EXISTS event_webhook_pembayaran;
DROP TABLE IF EXISTS transaksi_gateway_pembayaran;
DROP TABLE IF EXISTS pengiriman;
