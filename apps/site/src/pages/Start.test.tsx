/// <reference types="@testing-library/jest-dom/vitest" />
// Get started (/start/) as the build renders it. It opens with the npm install command (a
// copyable block), the peer dependencies and the npmjs.com package page, then the README's Use example as written, and
// shows no "not on a public package registry" text. The built page passes the copy check.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { checkHtml, componentNames } from '../../../../scripts/check-copy.mjs'
import { renderPage, renderRoute } from '../render'
import { App as FirstTest } from '../examples/FirstTest'
import { matchRoute } from '../routes'
import { SiteApp } from '../SiteApp'

// The site shell fetches the search Drawer when the page goes idle (SiteActions). Load it here first, so that fetch
// never resolves after this file's environment has closed (Vitest's EnvironmentTeardownError).
await import('../search/SearchDrawer')

const ROOT = path.resolve(import.meta.dirname, '../../../..')
const TEMPLATE = '<!doctype html><html lang="en-GB"><head><meta charset="utf-8" /><!--app-head--></head><body><div id="root"><!--app-html--></div></body></html>'
const INSTALL = 'npm install @munero/brickyard'
const NPM = 'https://www.npmjs.com/package/@munero/brickyard'
const PKG = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { peerDependencies: Record<string, string> }

/** The first tsx block under README.md's "## Use" heading: the example Get started shows as written. */
function readmeUse(): string {
  const readme = readFileSync(path.join(ROOT, 'README.md'), 'utf8')
  const use = readme.slice(readme.indexOf('\n## Use\n'))
  const match = /```tsx\n([\s\S]*?)\n```/.exec(use)
  if (!match?.[1]) throw new Error('README.md has no tsx block under ## Use')
  return match[1]
}

let main: HTMLElement
beforeAll(async () => {
  document.body.innerHTML = await renderRoute(matchRoute('/start/'))
  const found = document.querySelector('main')
  if (!found) throw new Error('no main')
  main = found
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard')
})

describe('Get started', () => {
  it('starts with the npm install command, the peer dependencies and the npmjs.com link', () => {
    const blocks = [...main.querySelectorAll('pre')].map((p) => p.textContent)
    expect(blocks[0]).toBe(INSTALL)
    const install = main.querySelector('h2#install')?.closest('section')
    if (!install) throw new Error('no Install section')
    const text = install.textContent ?? ''
    for (const [name, range] of Object.entries(PKG.peerDependencies)) expect(text).toContain(`${name} ${range}`)
    expect([...install.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toContain(NPM)
    expect(main.textContent).not.toMatch(/not on a public package registry/)
  })

  it('shows the stylesheet import and the BrickyardProvider example exactly as README.md does', () => {
    const blocks = [...main.querySelectorAll('pre')].map((p) => p.textContent)
    expect(readmeUse()).toContain("import '@munero/brickyard/styles.css'")
    expect(blocks).toContain(readmeUse())
  })

  it('shows a component and a test that agree: pressing Save takes review.status to success', async () => {
    const shown = [...main.querySelectorAll('pre')].map((p) => p.textContent ?? '')
    const file = readFileSync(path.join(ROOT, 'apps/site/src/examples/FirstTest.tsx'), 'utf8').trim()
    expect(shown).toContain(file)
    const test = shown.find((t) => t.includes('page.goto'))
    for (const words of ["goto('/?test')", "{ name: 'Save' }", "getByTestId('review.status')", "'data-state', 'success'"]) expect(test).toContain(words)
    window.history.replaceState(null, '', '/?test')
    document.body.innerHTML = ''
    const view = render(<FirstTest />)
    expect(document.documentElement).toHaveAttribute('data-test-mode')
    expect(screen.getByTestId('review.status')).toHaveAttribute('data-state', 'empty')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByTestId('review.status')).toHaveAttribute('data-state', 'success')
    view.unmount()
    window.history.replaceState(null, '', '/')
  })

  it('holds the command and the npmjs.com link in its built HTML, and passes the copy check', async () => {
    const html = await renderPage(TEMPLATE, matchRoute('/start/'))
    expect(html).toContain(INSTALL)
    expect(html).toContain(`href="${NPM}"`)
    const findings = checkHtml(html, { file: 'start/index.html', names: componentNames(ROOT), clientRendered: false })
    expect(findings.filter((f) => f.level === 'fail')).toEqual([])
  })

  it('copies the install command with its Copy button and says so', async () => {
    // userEvent.setup() installs a clipboard of its own, so the stand-in goes in after it.
    const user = userEvent.setup()
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const route = matchRoute('/start/')
    const page = await route.load()
    document.body.innerHTML = ''
    render(<SiteApp route={route}>{page}</SiteApp>)
    const button = screen.getByTestId('start.install.copy')
    // Two Copy buttons on the page: each is named for what it copies, its visible "Copy" first (WCAG 2.5.3).
    expect(button).toHaveAccessibleName('Copy the install command')
    expect(screen.getByTestId('start.use.copy')).toHaveAccessibleName('Copy the example')
    await user.click(button)
    expect(writeText).toHaveBeenCalledWith(INSTALL)
    expect(await screen.findByText('Copied the install command.')).toBeInTheDocument()
  })
})
