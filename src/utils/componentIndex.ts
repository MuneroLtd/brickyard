// An index file's components: Brickyard's index.json keeps them as a list of entries with a `name`, and an app's own
// index may key them by name instead. The component index kit compares two indexes through this, and the lint plugin
// (@munero/brickyard/eslint) reads each component's root roles through it, so an index in either shape works for both.
// No dependencies: the lint plugin runs it in Node.

/** An index's components by name, whether it keeps them as a list of entries with a `name` or as an object keyed by name. */
export function componentsByName(index: unknown): Record<string, unknown> {
  const components = typeof index === 'object' && index !== null ? (index as { components?: unknown }).components : undefined
  if (Array.isArray(components)) return Object.fromEntries(components.map((entry: { name?: string }) => [entry.name ?? '', entry]))
  return typeof components === 'object' && components !== null ? (components as Record<string, unknown>) : {}
}
