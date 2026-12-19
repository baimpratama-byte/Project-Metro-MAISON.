-- Manual rollback only. This removes idempotency history and allows an old
-- request key to be reused; back up and inspect this table before execution.
SELECT COUNT(*) AS checkout_keys,
       SUM(id_sale IS NOT NULL) AS completed_checkouts
FROM checkout_idempotensi;

DROP TABLE IF EXISTS checkout_idempotensi;
