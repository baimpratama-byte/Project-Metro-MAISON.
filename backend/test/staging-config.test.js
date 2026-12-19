import assert from 'node:assert/strict';
import test from 'node:test';
import { validateStagingConfiguration } from '../staging-config.js';

const validConfig = {
  DB_HOST: 'staging-db.internal',
  DB_PORT: '3306',
  DB_USER: 'maison_staging_app',
  DB_PASSWORD: 'staging-only-secret',
  DB_NAME: 'maison_staging',
  SESSION_SECRET: 'staging-session-secret-with-more-than-32-characters',
  MIDTRANS_ENVIRONMENT: 'sandbox',
  MIDTRANS_SERVER_KEY: 'SB-Mid-server-staging-test',
};

test('staging configuration accepts isolated database and sandbox values', () => {
  assert.doesNotThrow(() => validateStagingConfiguration(validConfig));
});

test('staging configuration rejects production database and privileged accounts', () => {
  assert.throws(
    () => validateStagingConfiguration({ ...validConfig, DB_NAME: 'maison' }),
    /DB_NAME must be exactly maison_staging/u,
  );
  assert.throws(
    () => validateStagingConfiguration({ ...validConfig, DB_USER: 'root' }),
    /dedicated maison_staging_app account/u,
  );
});

test('staging configuration rejects missing secrets and non-sandbox payment settings', () => {
  assert.throws(
    () => validateStagingConfiguration({ ...validConfig, SESSION_SECRET: 'short' }),
    /SESSION_SECRET must be a staging-only random value/u,
  );
  assert.throws(
    () => validateStagingConfiguration({ ...validConfig, MIDTRANS_ENVIRONMENT: 'production' }),
    /MIDTRANS_ENVIRONMENT must be sandbox/u,
  );
  assert.throws(
    () => validateStagingConfiguration({
      ...validConfig,
      MIDTRANS_SERVER_KEY: 'Mid-server-production-key',
    }),
    /Midtrans sandbox server key/u,
  );
});
