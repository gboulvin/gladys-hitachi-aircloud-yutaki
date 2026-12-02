// Integration configuration, filled in by the user from the manifest
// `config_schema`. Defaults MUST stay consistent with the manifest defaults.
export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  // Seconds between two reads of the cloud. Gladys polls at most once a
  // minute: slower intervals are applied by skipping the refreshes.
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults and force the types (a form can
 * deliver strings).
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const poll = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    email: String(raw.email ?? '').trim(),
    password: String(raw.password ?? ''),
    poll_frequency: Number.isFinite(poll) ? Math.min(3600, Math.max(60, poll)) : 300,
  };
}
