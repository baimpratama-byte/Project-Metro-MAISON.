const STAGING_DATABASE = 'maison_staging';
const STAGING_DATABASE_USER = 'maison_staging_app';
const PLACEHOLDER = /^(?:REPLACE_|CHANGE_ME|TODO)/iu;

export function validateStagingConfiguration(env = process.env) {
  const problems = [];
  if (env.DB_NAME !== STAGING_DATABASE) {
    problems.push(`DB_NAME must be exactly ${STAGING_DATABASE}`);
  }
  if (env.DB_USER !== STAGING_DATABASE_USER) {
    problems.push(`DB_USER must be the dedicated ${STAGING_DATABASE_USER} account`);
  }
  if (typeof env.DB_HOST !== 'string' || !env.DB_HOST.trim() || PLACEHOLDER.test(env.DB_HOST)) {
    problems.push('DB_HOST must be set to the approved staging database host');
  }
  if (typeof env.DB_PASSWORD !== 'string' || !env.DB_PASSWORD.trim()
      || PLACEHOLDER.test(env.DB_PASSWORD)) {
    problems.push('DB_PASSWORD must be a non-placeholder staging-only password');
  }
  if (typeof env.SESSION_SECRET !== 'string' || env.SESSION_SECRET.length < 32
      || PLACEHOLDER.test(env.SESSION_SECRET)) {
    problems.push('SESSION_SECRET must be a staging-only random value of at least 32 characters');
  }
  if (env.MIDTRANS_ENVIRONMENT !== 'sandbox') {
    problems.push('MIDTRANS_ENVIRONMENT must be sandbox');
  }
  if (env.MIDTRANS_SERVER_KEY && !env.MIDTRANS_SERVER_KEY.startsWith('SB-Mid-server-')) {
    problems.push('MIDTRANS_SERVER_KEY must be a Midtrans sandbox server key');
  }
  if (problems.length > 0) {
    throw new Error(`Unsafe staging configuration: ${problems.join('; ')}`);
  }
}
