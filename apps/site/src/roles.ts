// The roles a test finds on an element of the page and inside it, read from the elements: the role attribute, or the
// role HTML gives the tag (HTML Accessibility API Mappings, https://www.w3.org/TR/html-aam-1.0/). roles.test.tsx holds
// this to what Testing Library finds, over every component's catalogue states.

/** A role of its own for a tag, first match first. A tag that is not here has none worth finding by. */
const NATIVE: readonly (readonly [selector: string, role: string])[] = [
  ['a[href], area[href]', 'link'],
  ['button, input:is([type="button"], [type="submit"], [type="reset"], [type="image"])', 'button'],
  ['input[type="checkbox"]', 'checkbox'],
  ['input[type="radio"]', 'radio'],
  ['input[type="range"]', 'slider'],
  ['input[type="number"]', 'spinbutton'],
  ['input[type="search"]:not([list])', 'searchbox'],
  ['input:not([type]), input:is([type="text"], [type="email"], [type="tel"], [type="url"]):not([list]), textarea', 'textbox'],
  ['select:not([multiple], [size])', 'combobox'],
  ['h1, h2, h3, h4, h5, h6', 'heading'],
  ['img:not([alt=""])', 'img'],
  ['table', 'table'],
  ['th[scope="row"]', 'rowheader'],
  ['th', 'columnheader'],
  ['tr', 'row'],
  ['ul, ol, menu', 'list'],
  ['li', 'listitem'],
  ['figure', 'figure'],
  ['article', 'article'],
  ['code', 'code'],
  ['p', 'paragraph'],
  ['fieldset', 'group'],
  ['meter', 'meter'],
  ['progress', 'progressbar'],
  ['output', 'status'],
  ['dialog', 'dialog'],
  ['search', 'search'],
  ['nav', 'navigation'],
  ['main', 'main'],
  ['aside', 'complementary'],
  ['section:is([aria-label], [aria-labelledby])', 'region'],
  ['form:is([aria-label], [aria-labelledby])', 'form'],
  ['header:not(:is(article, aside, main, nav, section) *)', 'banner'],
  ['footer:not(:is(article, aside, main, nav, section) *)', 'contentinfo'],
]

/** What a test reaches for: landmarks, then the things a person works, each container before what it holds. */
const FINDABLE = [
  ...['banner', 'navigation', 'main', 'complementary', 'contentinfo', 'region', 'search', 'form'],
  ...['dialog', 'alertdialog', 'tablist', 'tab', 'tabpanel', 'toolbar', 'radiogroup', 'radio', 'listbox', 'option', 'grid', 'menu', 'menuitem', 'table', 'list', 'progressbar', 'meter'],
  ...['checkbox', 'switch', 'slider', 'spinbutton', 'combobox', 'searchbox', 'textbox', 'button', 'link'],
]

/** An element's role, or null where it has none a test can name. */
export function roleOf(element: Element): string | null {
  const given = element.getAttribute('role')?.trim().split(/\s+/)[0]
  const role = given || NATIVE.find(([selector]) => element.matches(selector))?.[1]
  return !role || role === 'generic' || role === 'none' || role === 'presentation' ? null : role
}

/** The roles a component's own test steps look for. */
export const rolesUsed = (steps: readonly string[]): ReadonlySet<string> => new Set(steps.flatMap((step) => [...step.matchAll(/getByRole\('(\w+)'/g)].map((m) => m[1] ?? '')))

/**
 * The roles to show of all those inside an element: the landmarks and controls, and any other that the component's own
 * test steps look for, in one order whatever order they came in.
 */
export function worthFinding(roles: Iterable<string>, steps: readonly string[]): readonly string[] {
  const used = rolesUsed(steps)
  const all = new Set(roles)
  return [...FINDABLE.filter((r) => all.has(r)), ...[...all].filter((r) => used.has(r) && !FINDABLE.includes(r)).sort()]
}

/** Every role inside an element that assistive technology, and so a test, can reach. */
export function rolesInside(root: Element): readonly string[] {
  const found = new Set<string>()
  for (const element of root.querySelectorAll('*')) {
    const role = roleOf(element)
    if (role && !element.closest('[aria-hidden="true"], [hidden], [inert]')) found.add(role)
  }
  return [...found]
}
