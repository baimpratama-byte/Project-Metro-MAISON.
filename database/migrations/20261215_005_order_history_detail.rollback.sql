ALTER TABLE detail_transaksi
  DROP INDEX idx_detail_sale_status,
  DROP COLUMN sku_snapshot,
  DROP COLUMN nama_varian_snapshot,
  DROP COLUMN nama_produk_snapshot;
