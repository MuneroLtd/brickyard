// An address that is safe to follow, for a component whose links are not `a` elements. React refuses to draw an `a` with a
// `javascript:` address, but React Aria follows the address of a row (`data-href`) by making and pressing an `a` of its
// own, which React never sees. A component that hands React Aria an address from data passes it through here.

/** Addresses that go to a page, a mail, or a phone. One with no scheme is relative. */
const SCHEMES = ['http', 'https', 'mailto', 'tel']

/** The address, or undefined for one with any other scheme (`javascript:`, `data:`), which is then no link. */
export function safeHref(href: string | undefined): string | undefined {
  // A browser skips spaces and control characters before a scheme, and tabs and line breaks inside it.
  // eslint-disable-next-line no-control-regex -- finding them is what it is for
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href?.replace(/^[\u0000-\u0020]+|[\t\n\r]/g, '') ?? '')?.[1]
  return scheme === undefined || SCHEMES.includes(scheme.toLowerCase()) ? href : undefined
}
