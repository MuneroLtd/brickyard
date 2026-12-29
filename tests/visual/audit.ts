// The in-page audit the visual suite runs (tests/visual/stress.spec.ts). page.evaluate serialises it, so it uses
// nothing from outside its own body. Each check and its source:
// - clipped: text cut off by overflow hidden/clip (WCAG 1.4.4 Resize Text and 1.4.12 Text Spacing fail when content
//   is lost; https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html → "content or functionality is lost").
//   An ellipsis is allowed only when the full text is exposed (a title or an accessible name holding it). A link or
//   button with no aria-label or aria-labelledby takes its name from its content (accname 1.2 step 2F,
//   https://www.w3.org/TR/accname-1.2/), so text cut inside one, and not aria-hidden, is still all in that name.
// - overflow: a box wider than the frame it sits in, or than the viewport (1.4.10 Reflow: no horizontal scrolling
//   at 320 CSS px; https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).
// - focus-ring: the focus indicator missing, or cut off by a clipping ancestor or the viewport (2.4.7 Focus
//   Visible, 2.4.13 Focus Appearance; https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html). The ring
//   is an outline on the element, near it, or on its ::before or ::after (a ring drawn inside a box whose own outline
//   is off), read with getComputedStyle's pseudo-element argument.
// - overlap: two pieces of visible text, or text and a control, drawn on top of each other (1.4.12 lists
//   "overlapping text" as the failure; Understanding 1.4.12 → "Examples of failures").
//   The ring must be something focus adds (an outline that was already there before focus says nothing), and it
//   must be drawn: not transparent, and at least 3:1 against the colour behind it (2.4.13: the indicator has 3:1
//   between its focused and unfocused pixels; 1.4.11 for the indicator as a graphical object).
// - target: a pointer target under 44 x 44 CSS px (2.5.5 Target Size (Enhanced), AAA;
//   https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html), with its inline exception: a link "in a
//   sentence or block of text", which takes its size from the line. A link alone in a list item or a table cell is
//   not in a sentence, so it gets no exception.
//   This check measures each target's own box, or, for a stretched link (an absolutely positioned ::before or ::after
//   over a larger box, as a whole-card link has), the box that pseudo-element covers, since a click there lands on it. axe-core's target-size rule (run by apps' own suites) also counts what
//   is drawn over a target, and it treats position: sticky as relative (dequelabs/axe-core#3720, open), so a target
//   that happens to sit under AppShell's sticky tab bar is reported though focus scrolls it clear (AppShell README).
//   An app's test scrolls such a target into view before running axe; target-size stays on.
// - field-font: text in a text field under 16 CSS px. iOS Safari zooms the whole page into such a field when it takes
//   focus, and the person has to zoom back out by hand (WebKit, "New Interaction Behaviors in iOS 10":
//   https://webkit.org/blog/7367/new-interaction-behaviors-in-ios-10/ ; MDN on font-size and zoom on inputs).
// - forced colours (forcedColors: true): the system replaces backgrounds and shadows, so a field with no border of
//   its own loses its edge (1.4.11 Non-text Contrast; https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
//   The ring checks above also run there, so a ring the system paints in the colour behind it is caught.
// - clipped boxes: a box (text or not) pushed past an ancestor with overflow hidden or clip is cut off for good;
//   only a scroller (auto, scroll) counts as a way to reach it.
// - prose-leak (proseTwins, below): a component inside Prose must look as it does outside Prose.

export type Check = 'clipped' | 'overflow' | 'page-overflow' | 'focus-ring' | 'overlap' | 'target' | 'field-font' | 'forced-colours' | 'prose-leak'

export interface Problem {
  readonly check: Check
  readonly where: string
  readonly detail: string
}

export interface AuditOptions {
  /** CSS selectors of the subtrees to audit (the page's main, or the overlays now open). */
  readonly roots: readonly string[]
  /** Frames the content must stay inside horizontally (the catalogue's cells); none means the viewport. */
  readonly frame?: string
  /** Also check focus rings (focuses every tabbable element in turn). */
  readonly focus: boolean
  /** Target size minimum in CSS px. */
  readonly minTarget: number
  /** The page is in forced colours: also check that fields keep a border. */
  readonly forcedColors?: boolean
}

export async function audit(opts: AuditOptions): Promise<Problem[]> {
  const problems: Problem[] = []
  const vw = document.documentElement.clientWidth
  const roots = opts.roots.flatMap((s) => Array.from(document.querySelectorAll<HTMLElement>(s)))
  const all: HTMLElement[] = []
  for (const r of roots) {
    all.push(r)
    for (const el of Array.from(r.querySelectorAll<HTMLElement>('*'))) all.push(el)
  }
  const styleCache = new Map<Element, CSSStyleDeclaration>()
  const cs = (el: Element): CSSStyleDeclaration => {
    let s = styleCache.get(el)
    if (!s) {
      s = getComputedStyle(el)
      styleCache.set(el, s)
    }
    return s
  }
  const snip = (s: string | null | undefined, n = 40): string => {
    const t = (s ?? '').replace(/\s+/g, ' ').trim()
    return t.length > n ? t.slice(0, n) + '…' : t
  }
  const describe = (el: Element): string => {
    const section = el.closest('[data-testid^="stress."]')?.getAttribute('data-testid') ?? 'overlay'
    const cap = el.closest('figure')?.querySelector('figcaption')?.textContent ?? ''
    const cls = Array.from(el.classList).find((c) => c.startsWith('by-')) ?? (el.getAttribute('class') ?? '').split(' ')[0] ?? ''
    const role = el.getAttribute('role')
    const name = el.getAttribute('aria-label') ?? el.textContent
    return section + (cap ? ' [' + cap + ']' : '') + ' ' + el.tagName.toLowerCase() + (cls ? '.' + cls : '') + (role ? '[role=' + role + ']' : '') + ' "' + snip(name) + '"'
  }
  const report = (check: Check, el: Element, detail: string) => problems.push({ check, where: describe(el), detail })

  // The one hidden test. content-visibility: hidden (what hidden="until-found" computes to; html.spec.whatwg.org
  // rendering#hidden-elements) leaves an element's contents unpainted, though layout queries still return their boxes
  // (css-contain-2 #using-cv-hidden); the parent recursion carries it to every descendant. content-visibility: auto
  // stays visible: on screen its contents are painted. checkVisibility() cannot stand in for this, since per CSSOM
  // View it looks at ancestors only, never the element's own value.
  const hiddenCache = new Map<Element, boolean>()
  const isVisuallyHidden = (el: Element): boolean => {
    if (el === document.body || el === document.documentElement) return false
    const known = hiddenCache.get(el)
    if (known !== undefined) return known
    const s = cs(el)
    const r = el.getBoundingClientRect()
    const hidden =
      s.display === 'none' ||
      s.visibility === 'hidden' ||
      s.opacity === '0' ||
      s.getPropertyValue('content-visibility') === 'hidden' ||
      s.clipPath === 'inset(50%)' ||
      s.clip === 'rect(0px, 0px, 0px, 0px)' ||
      (r.width <= 1 && r.height <= 1 && s.overflow !== 'visible') ||
      (el.parentElement !== null && isVisuallyHidden(el.parentElement))
    hiddenCache.set(el, hidden)
    return hidden
  }
  const clips = (s: CSSStyleDeclaration, axis: 'x' | 'y') => {
    const o = axis === 'x' ? s.overflowX : s.overflowY
    return o !== 'visible'
  }
  const isFormText = (el: Element) => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
  const hasText = (el: Element) => (el.textContent ?? '').trim().length > 0

  const isClamped = (s: CSSStyleDeclaration) => s.webkitLineClamp !== '' && s.webkitLineClamp !== 'none'
  // The part of a box that is not cut away by clipping ancestors (padding boxes) and the viewport's sides. For a
  // text's line boxes (ownText), a line-clamped owner clips its own text too: the lines past the clamp are not drawn,
  // so they cannot overlap what comes after it. A clamped ancestor clips in the block direction for the same reason.
  const visibleRect = (el: Element, r: DOMRect, ownText = false): { l: number; t: number; r: number; b: number } | null => {
    let l = r.left
    let t = r.top
    let rr = r.right
    let b = r.bottom
    const start = ownText && isClamped(cs(el)) ? el : el.parentElement
    for (let n = start; n && n !== document.documentElement; n = n.parentElement) {
      const s = cs(n)
      const clipY = clips(s, 'y') || isClamped(s)
      if (!clips(s, 'x') && !clipY) continue
      const nr = n.getBoundingClientRect()
      const pl = nr.left + n.clientLeft
      const pt = nr.top + n.clientTop
      if (clips(s, 'x')) {
        l = Math.max(l, pl)
        rr = Math.min(rr, pl + n.clientWidth)
      }
      if (clipY) {
        t = Math.max(t, pt)
        b = Math.min(b, pt + n.clientHeight)
      }
    }
    l = Math.max(l, 0)
    rr = Math.min(rr, vw)
    return rr - l > 0.5 && b - t > 0.5 ? { l, t, r: rr, b } : null
  }

  // --- clipped text ---
  for (const el of all) {
    if (isFormText(el) || !hasText(el)) continue
    const s = cs(el)
    const cx = clips(s, 'x') && el.scrollWidth > el.clientWidth + 1
    const cy = clips(s, 'y') && el.scrollHeight > el.clientHeight + 1
    if (!cx && !cy) continue
    if (isVisuallyHidden(el)) continue
    // A scroll container lets the reader reach the content; only a scroller that cannot take focus hides it from
    // keyboard users (axe scrollable-region-focusable), so that one is reported.
    const scrollsX = s.overflowX === 'auto' || s.overflowX === 'scroll'
    const scrollsY = s.overflowY === 'auto' || s.overflowY === 'scroll'
    if ((cx ? scrollsX : true) && (cy ? scrollsY : true)) {
      const reachable = el.tabIndex >= 0 || el.querySelector('a[href],button,input,select,textarea,[tabindex="0"]') !== null
      if (!reachable) report('clipped', el, 'scrolls but cannot take focus, so keyboard users cannot reach the hidden part')
      continue
    }
    const ellipsis = s.textOverflow === 'ellipsis' || isClamped(s)
    if (ellipsis) {
      const full = (el.textContent ?? '').trim()
      const owner = el.closest('[title],[aria-label]')
      const exposed = owner !== null && ((owner.getAttribute('title') ?? '').includes(full) || (owner.getAttribute('aria-label') ?? '').includes(full))
      if (exposed) continue
      const control = el.closest('a[href],button,[role="link"],[role="button"]')
      const namedFromContent =
        control !== null &&
        !control.hasAttribute('aria-label') &&
        !control.hasAttribute('aria-labelledby') &&
        el.closest('[aria-hidden="true"]') === null &&
        (control.textContent ?? '').includes(full)
      if (namedFromContent) continue
      report('clipped', el, 'truncated with an ellipsis but the full text is not exposed (title or accessible name)')
      continue
    }
    report('clipped', el, (cx ? 'width ' + el.scrollWidth + ' > ' + el.clientWidth : '') + (cx && cy ? ', ' : '') + (cy ? 'height ' + el.scrollHeight + ' > ' + el.clientHeight : ''))
  }

  // --- overflow of the frame or the viewport ---
  // The nearest ancestor (below the frame) that does not show horizontal overflow: a scroller (auto, scroll) lets
  // the reader reach what is past its edge; hidden or clip cuts it off for good.
  const horizontalClipper = (el: Element, stop: Element | null): { readonly n: Element; readonly scrolls: boolean } | null => {
    for (let n = el.parentElement; n && n !== stop && n !== document.body; n = n.parentElement) {
      const o = cs(n).overflowX
      if (o !== 'visible') return { n, scrolls: o === 'auto' || o === 'scroll' }
    }
    return null
  }
  const over: Element[] = []
  const cut: Element[] = []
  for (const el of all) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) continue
    const frame = opts.frame ? el.closest(opts.frame) : null
    const fr = frame ? frame.getBoundingClientRect() : { left: 0, right: vw }
    if (r.left >= fr.left - 1 && r.right <= fr.right + 1) continue
    if (isVisuallyHidden(el)) continue
    const clipper = horizontalClipper(el, frame)
    if (clipper?.scrolls) continue
    if (clipper) {
      // Inside its frame's clipping box nothing is lost; past that box, a box is cut off, text or not.
      const cr = clipper.n.getBoundingClientRect()
      if (r.left < cr.left - 1 || r.right > cr.right + 1) cut.push(el)
      continue
    }
    over.push(el)
  }
  for (const el of cut) {
    if (cut.some((o) => o !== el && o.contains(el))) continue
    const r = el.getBoundingClientRect()
    report('clipped', el, 'box ' + Math.round(r.left) + '..' + Math.round(r.right) + ' cut off by an ancestor with overflow hidden or clip')
  }
  // Report the outermost box that overflows, not every descendant that rides along with it.
  for (const el of over) {
    if (over.some((o) => o !== el && o.contains(el))) continue
    const r = el.getBoundingClientRect()
    const frame = opts.frame ? el.closest(opts.frame) : null
    const fr = frame ? frame.getBoundingClientRect() : { left: 0, right: vw }
    report('overflow', el, 'box ' + Math.round(r.left) + '..' + Math.round(r.right) + ' outside ' + (frame ? 'its frame' : 'the viewport') + ' ' + Math.round(fr.left) + '..' + Math.round(fr.right))
  }

  // --- overlap: text against text, and text against controls and icons ---
  interface Box {
    readonly owner: Element
    readonly frame: Element | null
    readonly l: number
    readonly t: number
    readonly r: number
    readonly b: number
  }
  const boxes: Box[] = []
  const frameOf = (el: Element) => (opts.frame ? el.closest(opts.frame) : null) ?? el.closest('[role=dialog],[role=listbox],[data-overlay-root]') ?? roots.find((r) => r.contains(el)) ?? null
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const owner = n.parentElement
      if (!owner || !(n.textContent ?? '').trim() || owner.closest('svg,select,option,script,style')) continue
      if (isVisuallyHidden(owner)) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      for (const rect of Array.from(range.getClientRects())) {
        // The middle of the line box: the content area of tightly set lines legitimately touches the next line.
        const inset = rect.height * 0.25
        const v = visibleRect(owner, new DOMRect(rect.left, rect.top + inset, rect.width, rect.height - 2 * inset), true)
        if (v) boxes.push({ owner, frame: frameOf(owner), ...v })
      }
    }
    for (const el of Array.from(root.querySelectorAll('input:not([type=hidden]),textarea,svg'))) {
      if (isVisuallyHidden(el)) continue
      const v = visibleRect(el, el.getBoundingClientRect())
      if (v) boxes.push({ owner: el, frame: frameOf(el), ...v })
    }
  }
  const seen = new Set<string>()
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i]!
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j]!
      if (a.owner === b.owner || a.frame !== b.frame) continue
      if (a.owner.contains(b.owner) && b.owner.tagName === 'svg') continue
      if (b.owner.contains(a.owner) && a.owner.tagName === 'svg') continue
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l)
      const h = Math.min(a.b, b.b) - Math.max(a.t, b.t)
      if (w <= 2 || h <= 2) continue
      const key = describe(a.owner) + ' × ' + describe(b.owner)
      if (seen.has(key)) continue
      seen.add(key)
      report('overlap', a.owner, 'drawn over ' + describe(b.owner) + ' (' + Math.round(w) + ' x ' + Math.round(h) + ' px)')
    }
  }

  // A pseudo-element's computed style (null where the engine cannot give one), and the box an absolutely positioned
  // one covers: its containing block's padding box less its insets (null when it is not generated, not absolute, or
  // an inset is not in px). The target check (a stretched link) and the ring check (a ring drawn on ::before/::after)
  // both read them.
  const PSEUDOS = ['::before', '::after'] as const
  const pseudoStyle = (el: Element, pseudo: string): CSSStyleDeclaration | null => {
    try {
      return getComputedStyle(el, pseudo)
    } catch {
      return null
    }
  }
  const generated = (ps: CSSStyleDeclaration) => ps.content !== 'none' && ps.content !== 'normal' && ps.content !== '' && ps.display !== 'none'
  const pseudoBox = (el: Element, ps: CSSStyleDeclaration): { l: number; t: number; r: number; b: number } | null => {
    if (!generated(ps) || ps.position !== 'absolute') return null
    const holder = cs(el).position !== 'static' ? el : (el as HTMLElement).offsetParent
    if (!holder) return null
    const px = (v: string) => (/^-?[\d.]+px$/.test(v) ? parseFloat(v) : Number.NaN)
    const inset = [ps.top, ps.right, ps.bottom, ps.left].map(px)
    if (inset.some((n) => Number.isNaN(n))) return null
    const hs = cs(holder)
    const hr = holder.getBoundingClientRect()
    return {
      l: hr.left + parseFloat(hs.borderLeftWidth) + inset[3]!,
      t: hr.top + parseFloat(hs.borderTopWidth) + inset[0]!,
      r: hr.right - parseFloat(hs.borderRightWidth) - inset[1]!,
      b: hr.bottom - parseFloat(hs.borderBottomWidth) - inset[2]!,
    }
  }

  // --- target size ---
  const TARGETS = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=option],[role=menuitem],[role=row][tabindex],[tabindex="0"]'
  const targets = new Set<Element>()
  for (const root of roots) {
    if (root.matches(TARGETS)) targets.add(root)
    for (const el of Array.from(root.querySelectorAll(TARGETS))) targets.add(el)
  }
  // Containers that take focus so a screen reader can land on them (an empty grid, a tab panel without focusable
  // content, a scrolling region) are not pointer targets: nothing happens when they are clicked.
  const CONTAINER = /^(tabpanel|group|grid|treegrid|listbox|region|dialog|table|rowgroup|list|tree|menu|tablist|toolbar|application|document)$/
  for (const el of targets) {
    if (el.closest('[inert]') || CONTAINER.test(el.getAttribute('role') ?? '')) continue
    if (!el.getAttribute('role') && (el as HTMLElement).tabIndex === 0 && !el.matches('a[href],button,input,select,textarea,summary')) continue
    let box: Element = el
    const own = el.getBoundingClientRect()
    if (own.width <= 1 || own.height <= 1) {
      // A visually hidden native input (checkbox, radio, switch): its label is what the pointer hits.
      const label = el.closest('label')
      if (!label) continue
      box = label
    } else if (isVisuallyHidden(el)) continue
    const s = cs(box)
    // 2.5.5's inline exception: a link set in a sentence or block of text takes its size from the line. "In a
    // sentence" means the block holding it has words of its own besides the link.
    if (s.display === 'inline' && (el.tagName === 'A' || el.getAttribute('role') === 'link')) {
      let block = el.parentElement
      while (block && cs(block).display.startsWith('inline')) block = block.parentElement
      const own = (block?.textContent ?? '').replace(el.textContent ?? '', '').trim()
      if (own.length > 0) continue
    }
    let r: { width: number; height: number } = box.getBoundingClientRect()
    // A stretched link (a whole-card link): its ::before or ::after is absolutely positioned over a larger box, and a
    // click anywhere on that box lands on the link, so that box is the pointer target. Its size is the containing
    // block's padding box less the pseudo-element's insets.
    for (const pseudo of PSEUDOS) {
      const ps = pseudoStyle(el, pseudo)
      const pb = ps ? pseudoBox(el, ps) : null
      if (!pb) continue
      const width = pb.r - pb.l
      const height = pb.b - pb.t
      if (width * height > r.width * r.height) r = { width, height }
    }
    if (r.width + 0.5 < opts.minTarget || r.height + 0.5 < opts.minTarget) report('target', el, Math.round(r.width * 10) / 10 + ' x ' + Math.round(r.height * 10) / 10 + ' px')
  }

  // --- text fields: 16 px at least, or iOS zooms the page ---
  for (const el of all) {
    if (!(el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !/^(checkbox|radio|range|color|file|hidden|button|submit|reset|image)$/.test(el.type)))) continue
    if (isVisuallyHidden(el)) continue
    const size = parseFloat(cs(el).fontSize)
    if (size < 15.95) report('field-font', el, 'text is ' + size + ' px; under 16 px iOS zooms the page when the field takes focus')
  }

  // --- forced colours: a field keeps a border of its own (or its frame's), since backgrounds are replaced ---
  if (opts.forcedColors) {
    const bordered = (n: Element) => {
      const s = cs(n)
      return (['Top', 'Right', 'Bottom', 'Left'] as const).filter((side) => s.getPropertyValue('border-' + side.toLowerCase() + '-style') !== 'none' && parseFloat(s.getPropertyValue('border-' + side.toLowerCase() + '-width')) > 0).length >= 2
    }
    for (const el of all) {
      const field = el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && /^(text|search|email|url|tel|password|number|)$/.test(el.type)) || (el.getAttribute('aria-haspopup') === 'listbox' && el.tagName === 'BUTTON')
      if (!field || isVisuallyHidden(el)) continue
      // The edge may be the field's own or a wrapper's that draws the field (a search box with its icon inside).
      let edged = false
      for (let n: Element | null = el, k = 0; n && k < 3 && !edged; n = n.parentElement, k++) edged = bordered(n)
      if (!edged) report('forced-colours', el, 'no border: in forced colours the field has no visible edge')
    }
  }

  // --- focus rings ---
  if (opts.focus) {
    // Colours as RGBA bytes, whatever syntax the engine computes them in (rgb(), color(srgb …), system colours).
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const rgba = (c: string): [number, number, number, number] | null => {
      if (!ctx) return null
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = 'rgba(0, 0, 0, 0)'
      ctx.fillStyle = c
      ctx.fillRect(0, 0, 1, 1)
      const d = ctx.getImageData(0, 0, 1, 1).data
      return [d[0]!, d[1]!, d[2]!, d[3]! / 255]
    }
    const luminance = ([r, g, b]: readonly number[]) => {
      const lin = (v: number) => {
        const x = v / 255
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!)
    }
    const contrast = (a: readonly number[], b: readonly number[]) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
      return (hi + 0.05) / (lo + 0.05)
    }
    // The solid colour behind a node: the nearest ancestor background that is opaque (null over an image or gradient).
    const groundOf = (n: Element | null): [number, number, number, number] | null => {
      // What is seen through a colour that is not opaque counts too: Chromium's forced Highlight is 80 % opaque.
      const through: [number, number, number, number][] = []
      const seen = (base: [number, number, number, number]) =>
        through.reduceRight<[number, number, number, number]>((under, c) => [0, 1, 2].map((i) => (c[i] ?? 0) * c[3] + (under[i] ?? 0) * (1 - c[3])).concat(1) as [number, number, number, number], base)
      for (let p = n; p; p = p.parentElement) {
        const s = cs(p)
        if (s.backgroundImage !== 'none') return null
        const c = rgba(s.backgroundColor)
        if (c && c[3] >= 0.99) return seen(c)
        if (c && c[3] > 0) through.push(c)
      }
      return seen([255, 255, 255, 1])
    }
    const outlineOf = (s: CSSStyleDeclaration) => s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor + ' ' + s.outlineOffset
    // Focus goes back where it was afterwards: an open dialog only hears Escape while focus is inside it.
    const before = document.activeElement
    const tabbable = Array.from(targets).filter((el) => el instanceof HTMLElement && el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && !el.closest('[inert],[aria-hidden="true"]')) as HTMLElement[]
    // The first outline drawn on or near el: on an element, or on its ::before or ::after (a ring drawn inside a box
    // whose own outline is off). A computed style is live, so its look and colour are read here, at this moment.
    // pseudo is '' for the element's own outline; ground and clipFrom are where the colour behind it and the clipping
    // ancestors are looked up from (a pseudo-element is drawn over its element, inside its containing block).
    interface Ring {
      readonly node: Element
      readonly pseudo: string
      readonly look: string
      readonly colour: string
      readonly ground: Element | null
      readonly clipFrom: Element | null
      readonly l: number
      readonly t: number
      readonly r: number
      readonly b: number
    }
    const drawsOutline = (x: CSSStyleDeclaration) => x.outlineStyle !== 'none' && parseFloat(x.outlineWidth) > 0
    const grow = (x: CSSStyleDeclaration) => parseFloat(x.outlineWidth) + (parseFloat(x.outlineOffset) || 0)
    const ringOf = (el: HTMLElement): Ring | null => {
      const near: Element[] = [el, ...Array.from(el.querySelectorAll('*'))]
      for (let n = el.parentElement, k = 0; n && k < 4; n = n.parentElement, k++) {
        near.push(n)
        if (n.tagName === 'LABEL') near.push(...Array.from(n.querySelectorAll('*')))
      }
      for (const n of near) {
        styleCache.delete(n)
        // A visually hidden native input draws the browser's ring on its 1 px self; the visible ring is elsewhere.
        if (hiddenCache.get(n) ?? isVisuallyHidden(n)) continue
        const s = cs(n)
        if (drawsOutline(s)) {
          const r = n.getBoundingClientRect()
          if (r.width === 0 && r.height === 0) continue
          const g = grow(s)
          // A ring whose outer edge is inside the element's own is drawn on the element, not on what is behind it.
          return { node: n, pseudo: '', look: outlineOf(s), colour: s.outlineColor, ground: g <= 0 ? n : n.parentElement, clipFrom: n.parentElement, l: r.left - g, t: r.top - g, r: r.right + g, b: r.bottom + g }
        }
        for (const pseudo of PSEUDOS) {
          const ps = pseudoStyle(n, pseudo)
          if (!ps || !generated(ps) || !drawsOutline(ps) || ps.visibility === 'hidden' || ps.opacity === '0') continue
          // An absolutely positioned pseudo-element covers a box of its own; any other is measured on its element.
          const nr = n.getBoundingClientRect()
          const box = pseudoBox(n, ps) ?? { l: nr.left, t: nr.top, r: nr.right, b: nr.bottom }
          if (box.r - box.l <= 0 && box.b - box.t <= 0) continue
          const g = grow(ps)
          // Clipped from its containing block outwards: the element itself when it positions the pseudo-element.
          const clipFrom = ps.position === 'absolute' && cs(n).position === 'static' ? n.parentElement : n
          return { node: n, pseudo, look: outlineOf(ps), colour: ps.outlineColor, ground: n, clipFrom, l: box.l - g, t: box.t - g, r: box.r + g, b: box.b + g }
        }
      }
      return null
    }
    for (const el of tabbable) {
      if (isVisuallyHidden(el) && !el.closest('label')) continue
      // What is drawn before focus, to tell a ring focus adds from an outline that is always there.
      const unfocused = document.activeElement === el ? null : ringOf(el)
      // A Tab keydown first, as a keyboard user's focus move has: React Aria draws its ring only for keyboard focus,
      // and WebKit gives it no other sign that this focus came from the keyboard.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
      el.focus()
      document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Tab', bubbles: true }))
      if (document.activeElement !== el) continue
      // React Aria sets data-focus-visible in a state update: let it render before measuring.
      await new Promise((resolve) => setTimeout(resolve, 0))
      const ring = ringOf(el)
      if (!ring) {
        report('focus-ring', el, 'no outline appears on focus (box-shadow rings vanish in forced colours)')
        continue
      }
      if (unfocused && unfocused.node === ring.node && unfocused.pseudo === ring.pseudo && unfocused.look === ring.look) {
        report('focus-ring', el, 'the outline is the same with and without focus, so it does not show focus')
        continue
      }
      const ringColour = rgba(ring.colour)
      if (!ringColour || ringColour[3] < 0.5) {
        report('focus-ring', el, 'the outline is transparent (' + ring.colour + ')')
        continue
      }
      const ground = groundOf(ring.ground)
      if (ground) {
        const ratio = contrast(ringColour, ground)
        if (ratio < 3) report('focus-ring', el, 'the ring is ' + ratio.toFixed(2) + ':1 against the colour behind it; 3:1 is the least (2.4.13, 1.4.11)')
      }
      for (let n = ring.clipFrom; n && n !== document.documentElement; n = n.parentElement) {
        const s = cs(n)
        if (!clips(s, 'x') && !clips(s, 'y')) continue
        const nr = n.getBoundingClientRect()
        const pl = nr.left + n.clientLeft
        const pt = nr.top + n.clientTop
        // A control bigger than the scroller showing it (with room for the ring) can never be wholly in view, so
        // its ring is judged only on the axis where it fits.
        const fitsX = ring.r - ring.l <= n.clientWidth + 0.5
        const fitsY = ring.b - ring.t <= n.clientHeight + 0.5
        const cutX = clips(s, 'x') && fitsX && (ring.l < pl - 0.5 || ring.r > pl + n.clientWidth + 0.5)
        const cutY = clips(s, 'y') && fitsY && (ring.t < pt - 0.5 || ring.b > pt + n.clientHeight + 0.5)
        if (cutX || cutY) {
          const box = [pl, pt, pl + n.clientWidth, pt + n.clientHeight].map(Math.round).join(',')
          const at = [ring.l, ring.t, ring.r, ring.b].map(Math.round).join(',')
          report('focus-ring', el, 'ring ' + at + ' cut off by ' + describe(n) + ' ' + box + ' (overflow ' + s.overflowX + '/' + s.overflowY + ')')
          break
        }
      }
      if (ring.l < -0.5 || ring.r > vw + 0.5) report('focus-ring', el, 'ring runs off the side of the viewport')
    }
    if (before instanceof HTMLElement && before !== document.body) before.focus()
    else (document.activeElement as HTMLElement | null)?.blur()
  }
  return problems
}

/** The page itself must not scroll sideways (1.4.10). */
export function pageOverflow(): string | null {
  const d = document.documentElement
  const vw = d.clientWidth
  if (d.scrollWidth <= vw + 1) return null
  // Name the boxes that stick out (the outermost ones, outside any scroller of their own).
  const out: Element[] = []
  for (const el of Array.from(document.body.querySelectorAll('*'))) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 || (r.right <= vw + 1 && r.left >= -1)) continue
    let scrolled = false
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).overflowX !== 'visible') scrolled = true
    if (!scrolled) out.push(el)
  }
  const outer = out.filter((el) => !out.some((o) => o !== el && o.contains(el))).slice(0, 5)
  const name = (el: Element) => (el.closest('[data-testid]')?.getAttribute('data-testid') ?? '') + ' ' + el.tagName.toLowerCase() + '.' + ((el.getAttribute('class') ?? '').split(' ')[0] ?? '')
  return 'page is ' + d.scrollWidth + ' px wide in a ' + vw + ' px viewport: ' + outer.map(name).join(', ')
}

/**
 * Prose must not restyle a component inside it. The stress page renders each component marked data-stress-twin
 * twice, inside Prose and outside it, in the same cell: every element of the two must compute the same look (the
 * properties Prose sets on plain HTML, plus colours), apart from the block margins Prose gives its own children.
 */
export function proseTwins(): Problem[] {
  const PROPS = ['color', 'background-color', 'text-decoration-line', 'display', 'overflow-x', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top-width', 'border-bottom-width', 'border-left-width', 'border-right-width', 'margin-inline-start', 'list-style-type', 'font-weight', 'border-radius']
  const out: Problem[] = []
  for (const cell of Array.from(document.querySelectorAll('[data-testid="stress.prose"] .cell-body'))) {
    const inside = Array.from(cell.querySelectorAll<HTMLElement>('[class*="by-Prose-prose"] [data-stress-twin]'))
    const outside = Array.from(cell.querySelectorAll<HTMLElement>('[data-stress-twin]')).filter((el) => !el.closest('[class*="by-Prose-prose"]'))
    for (const a of inside) {
      const key = a.getAttribute('data-stress-twin')
      const b = outside.find((o) => o.getAttribute('data-stress-twin') === key)
      const where = 'stress.prose [' + (cell.closest('figure')?.querySelector('figcaption')?.textContent ?? '') + '] ' + key
      if (!b) {
        out.push({ check: 'prose-leak', where, detail: 'no twin outside Prose to compare with' })
        continue
      }
      const as = Array.from(a.querySelectorAll('*'))
      const bs = Array.from(b.querySelectorAll('*'))
      if (as.length !== bs.length) {
        out.push({ check: 'prose-leak', where, detail: 'the two render different trees (' + as.length + ' and ' + bs.length + ' elements)' })
        continue
      }
      for (let i = 0; i < as.length; i++) {
        const x = getComputedStyle(as[i]!)
        const y = getComputedStyle(bs[i]!)
        const diff = PROPS.filter((p) => x.getPropertyValue(p) !== y.getPropertyValue(p))
        if (diff.length) {
          const el = as[i]!
          out.push({ check: 'prose-leak', where: where + ' ' + el.tagName.toLowerCase() + '.' + ((el.getAttribute('class') ?? '').split(' ')[0] ?? ''), detail: diff.map((p) => p + ': ' + x.getPropertyValue(p) + ' inside, ' + y.getPropertyValue(p) + ' outside').join('; ') })
          break
        }
      }
    }
  }
  return out
}
