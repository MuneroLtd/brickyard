// Component CSS that jsdom cannot read, checked in the stylesheet source: jsdom's CSS parser drops env(), and the
// theme files are not loaded by the component tests. Each case names the review finding it keeps closed.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const src = path.resolve(import.meta.dirname, '../src')
const read = (p) => fs.readFileSync(path.join(src, p), 'utf8')
/** The declarations of the first rule whose selector list is exactly `selector` (whitespace-insensitive). */
const rule = (css, selector) => {
  const want = selector.replace(/\s+/g, ' ').trim()
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (m[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim() === want) return m[2]
  return undefined
}

describe('component CSS jsdom cannot read', () => {
  it('the tab bar keeps clear of a phone home indicator (safe-area padding)', () => {
    const body = rule(read('AppNav/AppNav.module.css'), '.tabbar, .auto')
    expect(body).toBeDefined()
    expect(body).toMatch(/padding-bottom:\s*env\(safe-area-inset-bottom, 0\)/)
  })

  it('tab bar labels (--font-size-xs) are at least 12 px in every theme', () => {
    // The shipped themes, and the example of an app's own.
    const themes = [...fs.readdirSync(path.join(src, 'styles')).filter((f) => /^theme-.*\.css$/.test(f)).map((f) => 'styles/' + f), '../apps/harbour.css']
    expect(themes.length).toBeGreaterThanOrEqual(2)
    for (const f of themes) {
      const m = /--font-size-xs:\s*([\d.]+)rem/.exec(read(f))
      expect(m, f).not.toBeNull()
      expect(Number(m[1]) * 16, f).toBeGreaterThanOrEqual(12)
    }
  })

  it("a focus ring drawn inside an edge moves in by the ring's own width, so a theme's wider ring is not cut", () => {
    const modules = fs.readdirSync(src, { recursive: true }).filter((f) => String(f).endsWith('.module.css'))
    expect(modules.length).toBeGreaterThan(50)
    for (const f of modules) expect(read(String(f)), String(f)).not.toContain('outline-offset: calc(-1 * var(--focus-offset))')
  })

  it('a clamped Row text is a vertical box (jsdom drops -webkit-box-orient, and without it -webkit-line-clamp does nothing)', () => {
    const body = rule(read('RowList/RowList.module.css'), '.clamp')
    expect(body).toBeDefined()
    expect(body).toMatch(/display:\s*-webkit-box/)
    expect(body).toMatch(/-webkit-box-orient:\s*vertical/)
    expect(body).toMatch(/overflow:\s*hidden/)
  })

  // Inline-size containment sizes an element's inline axis as if it were empty (css-contain-3), so a size
  // container in a shrink-to-fit parent (justify-items: start, a flex item that does not grow, inline-block) is 0 px
  // wide unless it takes its width from its context. Derived from every module's CSS, so a new container is held too.
  it('every inline-size container takes its width from its context (inline-size: 100%, or justify-self: stretch)', () => {
    const modules = fs.readdirSync(src, { recursive: true }).filter((f) => String(f).endsWith('.module.css'))
    const containers = []
    for (const f of modules) {
      const css = read(String(f)).replace(/\/\*[\s\S]*?\*\//g, '')
      for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!/(^|;)\s*container-type:\s*inline-size\b/.test(m[2])) continue
        const where = String(f) + ' ' + m[1].replace(/\s+/g, ' ').trim()
        containers.push(where)
        expect(/(^|;)\s*(inline-size:\s*100%|justify-self:\s*stretch)\s*(;|$)/.test(m[2]), where).toBe(true)
      }
    }
    // The eight measured: AppBar, AppShell's action bar, Card, ChapterList, Disclosure, KeyValue, PageHeader, Tabs.
    expect(containers.length).toBeGreaterThanOrEqual(8)
  })
})
