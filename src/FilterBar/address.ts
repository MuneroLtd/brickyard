// The value of a FilterBar as an address holds it: ?status=open&status=late&customer=Ada. Plain functions, so a server
// reads the same address the same way.

/** One filter a list can have. */
export interface FilterBarFilter {
  /** Its name in the address, in the value, and as the `name` of its field in the panel. */
  readonly key: string
  /** What it filters by, in words: "Status". */
  readonly label: string
  /** The words of its values: `{ open: 'Open' }`. A value with none is shown as it is. */
  readonly values?: Readonly<Record<string, string>>
}

/** The filters set: the values of each, by key. A filter with none is left out. */
export type FilterValue = Readonly<Record<string, readonly string[] | undefined>>

/** Where the filters are read from: a query string, URLSearchParams, or the plain object a server page is given. */
export type FilterSource = string | URLSearchParams | Readonly<Record<string, string | readonly string[] | undefined>>

/** The filters it knows, each value once and none empty. */
export function pickFilters(filters: readonly FilterBarFilter[], valuesOf: (key: string) => readonly string[]): FilterValue {
  return Object.fromEntries(
    filters.flatMap(({ key }) => {
      const values = [...new Set(valuesOf(key).map((value) => value.trim()))].filter((value) => value !== '')
      return values.length > 0 ? [[key, values]] : []
    }),
  )
}

/** The values of one key, and never what every object inherits. */
export function valuesIn(value: Exclude<FilterSource, string | URLSearchParams>, key: string): readonly string[] {
  const own = Object.hasOwn(value, key) ? value[key] : undefined
  if (own === undefined) return []
  return typeof own === 'string' ? [own] : own
}

/** The filters set in an address. It takes the keys of `filters` only, and leaves out what is empty or said twice. */
export function readFilters(source: FilterSource, filters: readonly FilterBarFilter[]): FilterValue {
  if (typeof source !== 'string' && !(source instanceof URLSearchParams)) return pickFilters(filters, (key) => valuesIn(source, key))
  const params = new URLSearchParams(source)
  return pickFilters(filters, (key) => params.getAll(key))
}

/**
 * The address with these filters: what else is in it stays, except the keys in `drop` (the page number, which means
 * another page once the list has changed).
 */
export function writeFilters(source: string | URLSearchParams, value: FilterValue, filters: readonly FilterBarFilter[], { drop = [] }: { readonly drop?: readonly string[] } = {}): URLSearchParams {
  const params = new URLSearchParams(source)
  for (const key of [...filters.map((filter) => filter.key), ...drop]) params.delete(key)
  for (const [key, values] of Object.entries(pickFilters(filters, (name) => valuesIn(value, name)))) {
    for (const one of values ?? []) params.append(key, one)
  }
  return params
}
