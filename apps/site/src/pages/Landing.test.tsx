// The landing page as the build renders it (render.tsx, on the server), read as a reader and the
// copy check read it. The browser half (gradients, images above the fold, motion, contrast, three widths and both
// schemes) is tests/visual/site.spec.ts.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { setupUser } from '@munero/brickyard/test-kit'
import index from '@munero/brickyard/index.json'
import { checkHtml, componentNames } from '../../../../scripts/check-copy.mjs'
import { latestRelease } from '../../../../scripts/changelog.mjs'
import { contrastPairs, loadTheme, toCss } from '../../../../scripts/theme-lib.mjs'
import { renderPage, renderRoute } from '../render'
import { matchRoute } from '../routes'
import { BOARDING_TEST } from './front/boardingTest'
import { PARTS } from './front/parts'
import { Landing } from './Landing'

// The site shell fetches the search Drawer when the page goes idle (SiteActions). Load it here first, so that fetch
// never resolves after this file's environment has closed (Vitest's EnvironmentTeardownError).
await import('../search/SearchDrawer')

const ROOT = path.resolve(import.meta.dirname, '../../../..')
const TEMPLATE = '<!doctype html><html lang="en-GB"><head><meta charset="utf-8" /><!--app-head--></head><body><div id="root"><!--app-html--></div></body></html>'
const INSTALL = 'npm install @munero/brickyard'
const NPM = 'https://www.npmjs.com/package/@munero/brickyard'
const INSTALL_RE = /\b(?:npm (?:i|install|add)|npx|yarn add|pnpm (?:add|install)|bun add)\b/
const LATEST = latestRelease(readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'))

/** Words a sentence-case heading may still capitalise: names, and the acronyms and product names it uses. */
const NAMES = new Set([...index.components.map((c) => c.name), 'Brickyard', 'React', 'AI', 'WCAG', 'AAA'])

let main: HTMLElement
beforeAll(async () => {
  document.body.innerHTML = await renderRoute(matchRoute('/'))
  const found = document.querySelector('main')
  if (!found) throw new Error('no main')
  main = found
})

const links = () => [...main.querySelectorAll('a')]

describe('the landing page', () => {
  it('has one h1 of at most 10 words, in sentence case, naming the category', () => {
    const h1s = document.querySelectorAll('h1')
    expect(h1s).toHaveLength(1)
    const words = (h1s[0]?.textContent ?? '').trim().split(/\s+/)
    expect(words.length).toBeLessThanOrEqual(10)
    expect(words[0]).toMatch(/^[A-Z]/)
    for (const w of words.slice(1)) if (/^[A-Z]/.test(w)) expect(NAMES, `"${w}" is capitalised mid-heading`).toContain(w)
    expect(words.join(' ')).toMatch(/\bReact components\b/i)
  })

  it('has one primary action, "Install Brickyard" to /start/, with the component index beside it, before the example', () => {
    const primaries = [...main.querySelectorAll('[data-variant="primary"]')]
    expect(primaries.map((b) => [b.tagName, b.textContent?.trim(), b.getAttribute('href')])).toEqual([['A', 'Install Brickyard', '/start/']])
    const components = links().filter((a) => a.getAttribute('href') === '/components/')
    expect(components.map((a) => a.textContent?.trim())).toEqual(Array(2).fill(`See all ${index.components.length} components`))
    // In the order it is read: the headline, its text, the two actions, then the word, its button and the code.
    const order = ['h1', '[data-testid="site.lede"]', '[data-testid="site.start"]', '[data-testid="site.all"]', '[data-testid="site.state.word"]', '[data-testid="ferry.close"]', '[data-testid="site.test"]'].map((q) => main.querySelector(q))
    for (const [i, el] of order.slice(1).entries()) expect(order[i]?.compareDocumentPosition(el as Node), String(i)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('shows the npm install command in its Install section, below the hero, with the peers and the npmjs.com link', () => {
    const heading = main.querySelector('h2#install')
    const section = heading?.closest('section')
    if (!heading || !section) throw new Error('no Install section')
    expect([...section.querySelectorAll('pre')].map((pre) => pre.textContent)).toEqual([INSTALL, 'https://brickyard.munero.co.uk/llms.txt'])
    expect(section.querySelector('[data-testid="site.install.copy"]')?.textContent?.trim()).toBe('Copy')
    expect(section.textContent).toMatch(/\breact \^19\.0\.0\b.*\breact-dom \^19\.0\.0/)
    expect([...section.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toContain(NPM)
    // Not in the hero: everything before the Install heading names no install command (research.md D3).
    const before = document.createRange()
    before.setStartBefore(main.firstChild as Node)
    before.setEndBefore(heading)
    expect(before.toString()).not.toMatch(INSTALL_RE)
    expect(main.textContent).not.toMatch(/not on a public package registry/)
  })

  it('counts the components from index.json wherever it gives a number of them', () => {
    const counts = [...(main.textContent ?? '').matchAll(/(\d+) components/g)].map((m) => Number(m[1]))
    expect(counts.length).toBeGreaterThanOrEqual(2)
    expect(new Set(counts)).toEqual(new Set([index.components.length]))
  })

  it('names the newest CHANGELOG release, its date, and links its entry on /changelog/', async () => {
    expect(LATEST).not.toBeNull()
    const line = main.querySelector('[data-testid="site.whats-new"]')
    if (!line || !LATEST) throw new Error('no release line')
    expect(line.querySelector('time')?.getAttribute('datetime')).toBe(LATEST.date)
    const link = line.querySelector('a')
    expect(link?.textContent).toContain(LATEST.version)
    // The anchor is the id the changelog page itself gives that heading, so the link lands on it.
    const changelog = document.createElement('div')
    changelog.innerHTML = await renderRoute(matchRoute('/changelog/'))
    const heading = [...changelog.querySelectorAll('h2')].find((h) => h.textContent === LATEST.heading)
    expect(heading?.id).toBeTruthy()
    expect(link?.getAttribute('href')).toBe(`/changelog/#${heading?.id}`)
  })

  it('opens on idle, in the static page, with the button to press named beside the word', () => {
    const text = (id: string) => main.querySelector(`[data-testid="${id}"]`)?.textContent?.trim()
    expect(text('site.state.word')).toBe('idle')
    expect(main.querySelector('[data-testid="ferry.ramp"]')?.getAttribute('data-state')).toBe('idle')
    expect(text('ferry.close')).toBe('Close boarding')
    expect(text('site.state.say')).toBe('This test waits for the ramp to go up.')
    expect(text('ferry.press')).toBe('Press to turn the word above to success.')
    // The word, the card it is the state of and the check stand in one frame, and the card says what is left to do.
    const example = main.querySelector('[data-testid="site.example"]')
    for (const id of ['site.state.word', 'ferry.sailing', 'site.test']) expect(example?.querySelector(`[data-testid="${id}"]`), id).not.toBeNull()
    expect(example?.textContent).toContain('State of the ramp')
    expect(text('ferry.sailing')).toContain('19:15 to Lighthouse Island')
    expect(text('ferry.ramp')).toContain('idle: not started')
    // The row of the sailings that follows the button says so.
    expect(main.querySelector('[data-testid="ferry.sailings"] [data-key="lighthouse"]')?.textContent).toContain('follows the button')
    // What is printed is the whole check, though its last word is marked.
    expect(main.querySelector('[data-testid="site.test"]')?.textContent).toBe(BOARDING_TEST)
  })

  it('lists the parts of a form with the component, test ID and state each has at rest', () => {
    const rows = [...main.querySelectorAll('[data-testid="site.live.states"] > li')].map((row) => ['a[href^="/components/"]', 'code', '[data-shows]'].map((q) => row.querySelector(q)?.textContent))
    expect(rows).toEqual(PARTS.map((p) => [p.component, p.id, p.atRest]))
    for (const p of PARTS) expect(main.querySelector(`[data-testid="${p.id}"]`)?.getAttribute('data-state'), p.id).toBe(p.atRest)
    // The form opens part way through, so there is something to read before anything is pressed.
    expect(new Set(PARTS.map((p) => p.atRest)).size).toBeGreaterThanOrEqual(4)
  })

  it('links only components that exist', () => {
    const slugs = [...main.querySelectorAll('[data-testid="site.live.states"] a, [data-testid="site.work"] a')].map((a) => a.getAttribute('href'))
    const known = new Set(index.components.map((c) => `/components/${c.name.toLowerCase()}/`))
    expect(slugs.length).toBeGreaterThan(PARTS.length)
    for (const href of slugs) expect(known, String(href)).toContain(href)
  })

  it('shows more components at work, each named once', () => {
    const names = [...main.querySelectorAll('[data-testid="site.work"] a')].map((a) => a.textContent)
    expect(names.length).toBeGreaterThanOrEqual(10)
    expect(new Set(names).size).toBe(names.length)
  })

  it('names the light and the dark theme, with the contrast its own colours measure', () => {
    const halves = [...main.querySelectorAll('[data-testid="site.schemes"] > *')]
    expect(halves.map((h) => [h.getAttribute('data-theme'), h.querySelector('h3')?.textContent])).toEqual([
      ['light', 'Light theme'],
      ['dark', 'Dark theme'],
    ])
    const { modes } = toCss(loadTheme(path.join(ROOT, 'themes/munero.tokens.json')))
    for (const scheme of ['light', 'dark'] as const) {
      const pairs = contrastPairs(modes[scheme])
      const measured = [['ink', 'surface'], ['on-action', 'action'], ['success', 'success-soft'], ['danger', 'danger-soft']].map(([fg, bg]) => pairs.find((p) => p.fg === fg && p.bg === bg)?.ratio ?? 0)
      const said = [...main.querySelectorAll(`[data-testid="booking.${scheme}.contrast"] dd`)].map((dd) => dd.textContent ?? '')
      expect(said, scheme).toEqual(measured.map((r) => `${(Math.floor(r * 10) / 10).toFixed(1)}:1`))
      for (const text of said) expect(parseFloat(text)).toBeGreaterThanOrEqual(7)
    }
  })

  it('has the four sections in its menu, and accessibility, the changelog and contributing in the footer', () => {
    // The bar's links on a wide window, the tab bar on a phone (Shell.module.css draws one of them).
    for (const id of ['site.links', 'site.nav']) {
      const nav = [...document.querySelectorAll(`[data-testid="${id}"] a`)].map((a) => [a.textContent?.trim(), a.getAttribute('href')])
      expect(nav, id).toEqual([
        ['Get started', '/start/'],
        ['Components', '/components/'],
        ['Examples', '/examples/'],
        ['Docs', '/docs/'],
      ])
    }
    const hrefs = links().map((a) => a.getAttribute('href'))
    for (const p of ['/accessibility/', '/changelog/', '/docs/contributing/']) expect(hrefs).toContain(p)
  })

  it('links only headings the overview page has', async () => {
    const overview = document.createElement('div')
    overview.innerHTML = await renderRoute(matchRoute('/docs/overview/'))
    const anchors = [...document.querySelectorAll('a[href^="/docs/overview/#"]')].map((a) => (a.getAttribute('href') ?? '').split('#')[1] ?? '')
    expect(anchors.length).toBeGreaterThanOrEqual(1)
    for (const id of anchors) expect(overview.querySelector(`[id="${id}"]`), id).not.toBeNull()
    expect(existsSync(path.join(ROOT, 'docs/OVERVIEW.md'))).toBe(true)
  })

  it('has no decorative image: every img carries words, or stands in a chapter whose label is its words', () => {
    for (const img of main.querySelectorAll('img')) expect(img.getAttribute('alt')?.trim() || img.closest('[role="option"]')?.textContent?.trim()).toBeTruthy()
  })

  it('passes the copy check as built (scripts/check-copy.mjs)', async () => {
    const html = await renderPage(TEMPLATE, matchRoute('/'))
    const findings = checkHtml(html, { file: 'index.html', names: componentNames(ROOT), clientRendered: false })
    expect(findings.filter((f) => f.level === 'fail')).toEqual([])
  })
})

describe('the working example', () => {
  beforeEach(() => {
    // The page the tests above rendered as HTML.
    document.body.innerHTML = ''
  })

  const listed = (id: string) => screen.getByTestId('site.live.states').querySelector(`li[data-key="${id}"] [data-shows]`)?.textContent
  const word = () => screen.getByTestId('site.state.word').textContent
  const say = () => screen.getByTestId('site.state.say')

  it('does what the check beside the word says: idle, pending, success, and back', async () => {
    for (const words of ["getByTestId('ferry.ramp')", "'data-state', 'success'"]) expect(BOARDING_TEST).toContain(words)
    render(<Landing />)
    const field = screen.getByTestId('site.field')
    expect([word(), field.getAttribute('data-shows')]).toEqual(['idle', 'idle'])
    fireEvent.click(screen.getByRole('button', { name: 'Close boarding' }))
    // Read before anything is awaited: pending lasts 1.2 s, which a slow machine can spend between two lines.
    expect(screen.getByTestId('ferry.ramp')).toHaveTextContent('pending: going up')
    await waitFor(() => expect([word(), field.getAttribute('data-shows'), say().textContent]).toEqual(['pending', 'pending', 'The test is still waiting.']))
    await waitFor(() => expect(screen.getByTestId('ferry.ramp')).toHaveAttribute('data-state', 'success'), { timeout: 4000 })
    await waitFor(() => expect([word(), field.getAttribute('data-shows')]).toEqual(['success', 'success']))
    expect(say()).toHaveTextContent('The ramp is up: the test passes.')
    expect(screen.getByTestId('ferry.ramp')).toHaveTextContent('Done · 100 % · success')
    expect(screen.getByTestId('ferry.sailings').querySelector('[data-key="lighthouse"]')).toHaveTextContent('closed')
    fireEvent.click(screen.getByRole('button', { name: 'Open boarding' }))
    await waitFor(() => expect(word()).toBe('idle'))
  })

  it('says each change once to assistive technology, and ignores a second press while it closes', () => {
    render(<Landing />)
    expect(say()).toHaveAttribute('role', 'status')
    // The longest words, kept beside it to hold the room, are drawn by CSS and never in the page's text.
    expect(say().parentElement?.textContent).toBe(say().textContent)
    // Both presses in one go: on a slow machine a typed second press would come after the wait, and rightly open it again.
    fireEvent.click(screen.getByTestId('ferry.close'))
    expect(screen.getByTestId('ferry.ramp')).toHaveAttribute('data-state', 'pending')
    fireEvent.click(screen.getByTestId('ferry.close'))
    expect(screen.getByTestId('ferry.ramp')).toHaveAttribute('data-state', 'pending')
  })

  it('reports each part of the form as it is used: idle, pending, empty, success and error', async () => {
    const user = setupUser()
    render(<Landing />)
    expect(['message.text', 'message.language', 'message.status'].map(listed)).toEqual(['error', 'disabled', 'success'])
    // With nothing written there is nothing to send.
    await user.click(screen.getByRole('button', { name: 'Send message' }))
    expect(screen.getByTestId('message.send')).toHaveAttribute('data-state', 'idle')
    await user.click(screen.getByRole('switch', { name: 'Send a translation too' }))
    await waitFor(() => expect(listed('message.language')).toBe('idle'))
    fireEvent.change(screen.getByRole('textbox', { name: 'Message to passengers' }), { target: { value: 'The 19:50 leaves 10 minutes late.' } })
    await waitFor(() => expect(listed('message.text')).toBe('idle'))
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }))
    // The words cannot change while they are sent. Read before anything is awaited, as above.
    expect(screen.getByRole('textbox', { name: 'Message to passengers' })).toHaveAttribute('readonly')
    await waitFor(() => expect([listed('message.send'), listed('message.status')]).toEqual(['pending', 'empty']))
    await waitFor(() => expect([listed('message.send'), listed('message.status')]).toEqual(['idle', 'success']), { timeout: 4000 })
    expect(screen.getByTestId('message.status')).toHaveTextContent('Messages sent tonight: 2')
  })

  it('shows the chapter that is chosen, large', () => {
    render(<Landing />)
    const picture = () => screen.getByTestId('film.picture').querySelector('img')?.getAttribute('alt')
    expect(picture()).toBe('The ferry beside a quay at sunset.')
    fireEvent.click(screen.getByRole('option', { name: /Past the lighthouse/ }))
    expect(picture()).toBe('The ferry passing a red and white lighthouse.')
  })

  it('orders from the café, in its own theme', () => {
    render(<Landing />)
    fireEvent.click(screen.getByRole('radio', { name: 'Pie' }))
    fireEvent.click(screen.getByRole('button', { name: 'Order pie' }))
    expect(screen.getByText('Your pie is ordered')).toBeInTheDocument()
    expect(screen.getByTestId('cafe.dish').closest('[data-by-theme]')).toHaveAttribute('data-by-theme', 'harbour')
  })

  it('cuts the sailings to those still to leave', async () => {
    const user = setupUser()
    render(<Landing />)
    const rows = () => [...screen.getByTestId('ferry.sailings').querySelectorAll('tbody tr')].map((row) => row.getAttribute('data-key'))
    expect(rows().slice(0, 2)).toEqual(['early', 'sailed'])
    await user.click(screen.getByRole('button', { name: 'Still to leave' }))
    expect(rows()[0]).toBe('lighthouse')
  })

  it('says of each card of the example that it is one', () => {
    render(<Landing />)
    for (const id of ['ferry.sailing', 'ferry.aboard', 'ferry.tonight', 'booking.light', 'booking.dark']) expect(screen.getByTestId(id), id).toHaveTextContent('example')
  })

  it('opens the example dialog, and booking closes it, says so and gives focus back', async () => {
    const user = setupUser()
    render(<Landing />)
    const [book] = screen.getAllByRole('button', { name: 'Book crossing' })
    if (!book) throw new Error('no button')
    await user.click(book)
    const dialog = await screen.findByRole('dialog', { name: 'Book crossing' })
    expect(dialog).toHaveTextContent('nothing is sent')
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByTestId('booking.light.status')).toHaveTextContent('Crossing booked.')
    expect(screen.getByTestId('booking.dark.status')).toHaveTextContent('')
    await waitFor(() => expect(book).toHaveFocus())
  })

  it('says whether the switch is on beside its state, which stays idle', async () => {
    const user = setupUser()
    render(<Landing />)
    const row = screen.getByTestId('site.live.states').querySelector('li[data-key="message.translate"]')
    expect(row).toHaveTextContent('idlenot checked')
    await user.click(screen.getByRole('switch', { name: 'Send a translation too' }))
    expect(row).toHaveTextContent('idlechecked')
  })

  it('refuses a booking for no passengers, and says why', async () => {
    const user = setupUser()
    render(<Landing />)
    const [people] = screen.getAllByRole('textbox', { name: 'Passengers' })
    if (!people) throw new Error('no field')
    await user.clear(people)
    await user.tab()
    expect(screen.getByTestId('booking.light.people')).toHaveTextContent('Enter 1 to 9.')
    for (const book of screen.getAllByRole('button', { name: 'Book crossing' })) expect(book).toBeDisabled()
    await user.type(people, '3')
    await user.tab()
    for (const book of screen.getAllByRole('button', { name: 'Book crossing' })) expect(book).toBeEnabled()
  })

  it('changes the booking in both schemes at once', () => {
    render(<Landing />)
    const singles = screen.getAllByRole('button', { name: 'Single' })
    expect(singles).toHaveLength(2)
    fireEvent.click(singles[0] as HTMLElement)
    for (const single of singles) expect(single).toHaveAttribute('aria-pressed', 'true')
  })
})
