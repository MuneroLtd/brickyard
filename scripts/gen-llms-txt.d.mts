// Types for scripts/gen-llms-txt.mjs, as the site's build (apps/site/vite.config.ts, apps/site/twin-modules.ts) imports it.

/** The public URL llms.txt's relative links resolve against (its Base URL line). */
export const BASE_URL: string

/**
 * Every file the site serves for agents and crawlers, by path under the site root: llms.txt, the testing pages, each
 * component's and doc's markdown twin (<route>index.md), sitemap.xml and robots.txt.
 */
export function siteFiles(root: string): Record<string, string>

/** The [name](url) entries of llms.txt's link lists, each with its note. */
export function links(text: string): Array<{ name: string; url: string; note: string }>

/** Where a URL on the site is in the built trees: components/… in apps/catalog/dist, anything else in apps/site/dist. */
export function builtPath(url: string): string

/**
 * The committed llms.txt and, with built, every page of the built apps/site/dist and the built copy of the schema
 * index.json names as its $schema, that differs from what the generators give.
 */
export function staleFiles(root: string, options?: { readonly built?: boolean }): string[]

/** The file name of a page's markdown twin under its route. */
export const TWIN_FILE: string

/** A page's markdown twin, by its route: "/docs/x/" gives "/docs/x/index.md". */
export function twinOf(route: string): string

/** A component's route, from its index.json name: "/components/<lower-case name>/". */
export function componentRoute(name: string): string

/**
 * What is wrong with the built site's routes, one line each, naming the route: missing from sitemap.xml or llms.txt, no
 * twin, an unlinked twin or /llms.txt, a sitemap entry with no page, or a missing or incomplete search.json.
 */
export function routeProblems(root: string): string[]
