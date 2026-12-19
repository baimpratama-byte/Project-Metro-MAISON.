-- Rollback for 20261215_002_customer_auth.sql
-- WARNING: this removes customer email/phone data and invalidates all sessions.
-- Back up the database and verify the counts before executing.

SELECT
  COUNT(*) AS pengguna_total,
  SUM(email IS NOT NULL) AS email_values_to_remove,
  SUM(no_telepon IS NOT NULL) AS phone_values_to_remove
FROM pengguna;

SELECT COUNT(*) AS sessions_to_remove FROM sesi_auth;

DROP TABLE IF EXISTS sesi_auth;

ALTER TABLE pengguna
  DROP INDEX IF EXISTS uq_pengguna_email,
  DROP COLUMN IF EXISTS no_telepon,
  DROP COLUMN IF EXISTS email;
