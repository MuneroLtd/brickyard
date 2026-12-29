// Each component's other names (meta.json `aliases`), for the filter on /components/. A module of its own, so that only
// that page carries them: components.ts is in every page's script.
const names = import.meta.glob<string>('../../../src/*/meta.json', { eager: true, import: 'name' })
const aliases = import.meta.glob<readonly string[]>('../../../src/*/meta.json', { eager: true, import: 'aliases' })

export const ALIASES: Readonly<Record<string, readonly string[]>> = Object.fromEntries(Object.entries(names).map(([file, name]) => [name, aliases[file] ?? []]))
