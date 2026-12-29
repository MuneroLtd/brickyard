// The test-ID scheme (docs/OVERVIEW.md → AI-native testability), enforced rather than only described. A test finds a control by
// its role and name first, and by a test ID only where role and name do not single it out. A test ID is
// `<area>.<component>.<element>`: kebab-case segments joined by dots, at least two for a root (`checkout.address-form`),
// each starting with a letter, so no segment can be a data value or an index. A component takes `testId` on its root
// and derives each part's ID from it (`${testId}.input`), so one ID at the call site names the whole tree; without a
// `testId` it renders no `data-testid` at all. A list puts one part ID on every item and tells the items apart with
// `data-key`, the item's stable id, never its index.
//
// Outside production builds an off-scheme root or part throws, naming the scheme, so an ID built at run time (which a
// lint rule cannot read) fails the first test that renders it. Production builds check nothing: the bundler replaces
// `process.env.NODE_ENV`, as React's own development checks rely on.

declare const process: { readonly env: { readonly NODE_ENV?: string } }

/** One segment: lower-case letters and digits in kebab-case, starting with a letter (a pattern's source). */
export const SEGMENT = '[a-z][a-z0-9]*(?:-[a-z0-9]+)*'

/** A test ID: two segments or more, joined by dots (`checkout.address-form`, `review.note-box.save`). */
export const TEST_ID_PATTERN: RegExp = new RegExp(`^${SEGMENT}(?:\\.${SEGMENT})+$`)

/** A part's name, appended to the root's ID: one segment or more, joined by dots (`input`, `more-sheet`, `add.menu`). */
export const TEST_ID_PART_PATTERN: RegExp = new RegExp(`^${SEGMENT}(?:\\.${SEGMENT})*$`)


/** The test-ID contract (docs/OVERVIEW.md → AI-native testability): one ID at the call site names the whole tree. */
export interface TestIdProps {
  /**
   * `<area>.<component>` in kebab-case, e.g. `checkout.address-form`. The root gets it as `data-testid`; parts get
   * `${testId}.<part>` (see the component's README for its parts). Never put data values, indexes or
   * translated text in it.
   */
  readonly testId?: string | undefined
}

/** Whether a string is a test ID on the scheme. */
export function isTestId(value: string): boolean {
  return TEST_ID_PATTERN.test(value)
}

function checking(): boolean {
  return process.env.NODE_ENV !== 'production'
}

function checkedRoot(testId: string): string {
  if (checking() && !isTestId(testId)) {
    throw new Error(
      `"${testId}" is not a test ID: write <area>.<component>.<element> in kebab-case, at least two segments, each starting with a letter (e.g. checkout.address-form), with no data value, index or translated text.`,
    )
  }
  return testId
}

/**
 * `data-testid` for the root (no part) or a named part: `testId`, or `${testId}.${part}`; undefined when the caller
 * gave no testId. Outside production an off-scheme root or part throws.
 */
export function tid(testId: string | undefined, part?: string): string | undefined {
  if (testId === undefined || testId === '') return undefined
  const root = checkedRoot(testId)
  if (part === undefined) return root
  if (checking() && !TEST_ID_PART_PATTERN.test(part)) {
    throw new Error(`"${part}" is not a test-ID part: kebab-case segments joined by dots, each starting with a letter (e.g. input, more-sheet).`)
  }
  return `${root}.${part}`
}

/** What a widget registry's type id or a page layout's instance id may hold (letters, digits, dots, hyphens). */
export const KEY_PATTERN: RegExp = /^[a-z0-9][a-z0-9.-]*$/

/** The prefix of an escaped key: a key on the scheme that starts with it is escaped too, so the mapping stays one to one. */
const ESCAPED = 'k0'

/**
 * A key as a test-ID part, one to one. A key already on the part pattern that does not start with `k0` stays itself
 * (`waiting`, `sales.orders`); any other becomes `k0` and the key with `q` written `qq`, `.` written `qd` and `-`
 * written `qh`, one segment of letters and digits (`2fa.status` → `k02faqdstatus`, `24h` → `k024h`). Unchanged keys
 * never start with `k0` and escaped ones always do, and the escape reads back one way only (fromTestIdKey), so no two
 * keys give the same part.
 */
export function testIdKey(key: string): string {
  if (TEST_ID_PART_PATTERN.test(key) && !key.startsWith(ESCAPED)) return key
  return ESCAPED + key.replace(/[q.-]/g, (c) => (c === 'q' ? 'qq' : c === '.' ? 'qd' : 'qh'))
}

/** The key a test-ID part was made from by testIdKey (for a test that reads a key back from a rendered ID). */
export function fromTestIdKey(part: string): string {
  if (!part.startsWith(ESCAPED)) return part
  const escaped = { q: 'q', d: '.', h: '-' } as const
  return part.slice(ESCAPED.length).replace(/q(.)/g, (_, c: string) => {
    const plain = escaped[c as keyof typeof escaped]
    if (plain === undefined) throw new Error(`"${part}" is not an escaped test-ID key: q is followed by q, d or h`)
    return plain
  })
}

/**
 * A test ID ending in a stable code key, `${base}.${testIdKey(key)}`: a registry's widget type (`sales.orders`), a
 * layout's instance id, a component's name. For controls a test addresses one by one by that key (WidgetGrid's
 * `widget.<id>`, `add.<type-id>`); the items of a data list still share one part ID and carry `data-key` (itemIds).
 * A key on the scheme is used as it is; any other key a registry or a layout allows (a digit first, `a..b`) is escaped
 * by testIdKey. Undefined when there is no base. Outside production a base off the part pattern, or a key no registry
 * or layout allows (capitals, spaces, empty), throws. The lint rule (@munero/brickyard/eslint, testid-scheme) accepts a
 * key only through this call, so every key in an ID is visible.
 */
export function keyedTid(base: string | undefined, key: string): string | undefined {
  if (base === undefined || base === '') return undefined
  if (checking() && !TEST_ID_PART_PATTERN.test(base)) {
    throw new Error(`"${base}" is not a test ID or the start of one: kebab-case segments joined by dots, each starting with a letter.`)
  }
  if (checking() && !KEY_PATTERN.test(key)) {
    throw new Error(`"${key}" is not a test-ID key: lower-case letters, digits, dots and hyphens, starting with a letter or digit (a stable code key such as a widget type, never words or a data value).`)
  }
  return `${base}.${testIdKey(key)}`
}

/** The attributes of one item in a list: its stable id as `data-key`, and its part's `data-testid` when a testId was given. */
export function itemIds(testId: string | undefined, part: string, key: string): { readonly 'data-testid'?: string; readonly 'data-key': string } {
  const id = tid(testId, part)
  return id === undefined ? { 'data-key': key } : { 'data-testid': id, 'data-key': key }
}
