ALTER TABLE detail_transaksi
  ADD COLUMN nama_produk_snapshot varchar(100) NULL AFTER subtotal,
  ADD COLUMN nama_varian_snapshot varchar(50) NULL AFTER nama_produk_snapshot,
  ADD COLUMN sku_snapshot varchar(50) NULL AFTER nama_varian_snapshot,
  ADD INDEX idx_detail_sale_status (id_sale);

UPDATE detail_transaksi d
JOIN varian_produk v ON v.id_variant = d.id_variant
JOIN produk p ON p.id_product = v.id_product
SET d.nama_produk_snapshot = COALESCE(d.nama_produk_snapshot, p.nama_produk),
    d.nama_varian_snapshot = COALESCE(d.nama_varian_snapshot, v.nama_varian),
    d.sku_snapshot = COALESCE(d.sku_snapshot, v.sku);
