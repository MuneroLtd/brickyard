// The private npm registry every release is published to, from the environment: MUNERO_NPM_REGISTRY, set on the publish
// receiver and as a repository variable. No file names the host. Readers: scripts/release.mjs (publish-tag and
// forgejo-release, and the publish record's `registry:` line).

/**
 * The registry's address, ending in a slash.
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export function registryUrl(env = process.env) {
  const value = env.MUNERO_NPM_REGISTRY ?? ''
  if (!/^https:\/\/[A-Za-z0-9.-]+(?::\d+)?\/(?:[^\s?#]*\/)?$/.test(value)) throw new Error('refusing: MUNERO_NPM_REGISTRY is not set to an https address ending in /')
  return value
}
