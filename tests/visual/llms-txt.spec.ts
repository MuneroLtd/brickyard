// /llms.txt (llmstxt.org) on the built landing page: served as text, linked from the page (a visible link and
// <link rel="describedby">), and every link in it answers on the built site with what it says it is. The deploy puts the
// catalogue's build at /catalogue/ beside the site; here each is served on its own port
// by playwright.config.ts, so a catalogue/ link is fetched from the catalogue's server. components/index.json is the
// site's own copy.
import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

const SITE = 'http://127.0.0.1:5196/'
const CATALOGUE = 'http://127.0.0.1:5198/'
const { version } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../package.json'), 'utf8')) as { version: string }

/** Every [name](url) in the file's link lists, resolved against its Base URL as llmstxt.org says. */
function links(text: string): { name: string; url: URL }[] {
  const base = /^Base URL: (\S+)$/m.exec(text)?.[1]
  if (!base) throw new Error('llms.txt has no Base URL line')
  return [...text.matchAll(/^- \[([^\]]+)\]\(([^)\s]+)\)/gm)].map((m) => ({ name: m[1] ?? '', url: new URL(m[2] ?? '', base) }))
}

/** Where the built site serves a public URL under test: the catalogue's server for /catalogue/, the site's for the rest. */
function served(url: URL): string {
  const rest = url.pathname.slice(1) + url.search
  return rest.startsWith('catalogue/') ? CATALOGUE + rest.slice('catalogue/'.length) : SITE + rest
}

test('llms.txt is served as text and linked from the landing page', async ({ page, request }) => {
  const res = await request.get(SITE + 'llms.txt')
  expect(res.status()).toBe(200)
  expect(res.headers()['content-type']).toMatch(/^text\/(plain|markdown)\b/)
  expect(res.headers()['content-type'], 'the charset the live host sends').toMatch(/charset=utf-8/i)
  const text = await res.text()
  expect(text.startsWith('# Brickyard\n')).toBe(true)
  expect(text).toContain(`@munero/brickyard ${version}`)
  // llmstxt.org's shape on the file as served: one H1, a blockquote summary straight after it, then H2 sections that
  // hold every link list (detail above the first H2 uses H3 only).
  const lines = text.split('\n')
  expect(lines.filter((l) => /^# /.test(l))).toHaveLength(1)
  expect(lines.slice(1).find((l) => l !== '')).toMatch(/^> \S/)
  const firstH2 = lines.findIndex((l) => /^## \S/.test(l))
  expect(firstH2, 'an H2 section').toBeGreaterThan(0)
  const linkLines = lines.flatMap((l, i) => (/^- \[[^\]]+\]\(/.test(l) ? [i] : []))
  expect(linkLines.length).toBeGreaterThanOrEqual(8)
  expect(Math.min(...linkLines), 'every link list is under an H2').toBeGreaterThan(firstH2)
  for (const [i, l] of lines.entries()) if (/^## \S/.test(l)) expect(lines.slice(i + 1).find((x) => x !== ''), l).toMatch(/^- \[/)

  await page.goto(SITE + 'llms.txt')
  await expect(page.locator('body')).toContainText('# Brickyard')

  await page.goto(SITE)
  await expect(page.getByTestId('site.header')).toBeVisible()
  await expect(page.locator('link[rel="describedby"]')).toHaveAttribute('href', '/llms.txt')
  const link = page.getByRole('link', { name: 'llms.txt' })
  await expect(link).toBeVisible()
  expect(new URL((await link.getAttribute('href')) ?? '', page.url()).href).toBe(SITE + 'llms.txt')
})

const titleOf = (html: string) => /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? ''

test('every link in llms.txt resolves on the built site', async ({ request }) => {
  const text = await (await request.get(SITE + 'llms.txt')).text()
  const all = links(text)
  // The walk must see the links: the index, the catalogue, test mode and the testing pages.
  expect(all.length).toBeGreaterThanOrEqual(8)
  // A missing file on a preview server can come back as the site's own page with a 200, so each answer is checked for
  // what it should be, not only its status.
  const fallback = await (await request.get(SITE)).text()
  // As on the live host, a file the site does not have is a 404, not the landing page.
  expect((await request.get(SITE + 'testing/no-such-page.md')).status()).toBe(404)
  for (const { name, url } of all) {
    expect(url.origin, name).toBe('https://brickyard.munero.co.uk')
    const res = await request.get(served(url))
    expect(res.status(), `${name}: ${url.href}`).toBe(200)
    const type = res.headers()['content-type'] ?? ''
    const body = await res.text()
    if (url.pathname.endsWith('.json')) {
      expect(type, name).toMatch(/^application\/json\b/)
      const json = JSON.parse(body) as { version: string; components: unknown[] }
      expect(json.version, name).toBe(version)
      expect(json.components.length, name).toBeGreaterThan(0)
    } else if (url.pathname.endsWith('.md')) {
      expect(type, name).toMatch(/^text\/(plain|markdown)\b/)
      expect(type, `${name}: the charset the live host sends`).toMatch(/charset=utf-8/i)
      expect(body, name).toMatch(/^# \S/)
    } else {
      expect(type, name).toMatch(/^text\/html\b/)
      // Home is the front page itself; any other page that comes back as it is missing.
      if (url.pathname === '/') expect(body, name).toBe(fallback)
      else expect(titleOf(body), name).not.toBe(titleOf(fallback))
      expect(titleOf(body), name).toMatch(/Brickyard/)
    }
  }
})
