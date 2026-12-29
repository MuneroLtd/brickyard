'use client'
// WidgetGrid: renders a page layout (layout.ts) from an app's widget registry, and lets the user redesign it (P61–P70).
//
// Not editing: a plain grid. Widgets sit where the layout puts them on the expanded grid (12 columns by default); on
// medium widths they keep their reading order with spans scaled; on compact widths they stack, one per row.
// Editing (Edit layout): every widget shows an Arrange menu and Remove in its header, and the toolbar offers Add
// widget, Undo, Reset to default and Done. Moving and resizing work three ways, so no one needs to drag:
//   - drag the handle (move) or the corner grip (resize) with any pointer, on expanded widths and up;
//   - focus the handle: arrow keys move one step, Shift + arrow keys resize, Escape cancels a drag;
//   - the Arrange menu: Move up/down/left/right, Wider, Narrower, Taller, Shorter (WCAG 2.5.7 single-pointer alternative).
// The handle exists only where the grid is drawn from the layout's columns (expanded and up): on a medium grid the
// cells flow in reading order, so a drag has nowhere exact to land and the Arrange menu does the work. On a compact
// (phone) grid widgets stack at their own height, so only their order means anything: the Arrange menu offers Move up
// and Move down, and each steps one place through that stacked order. Every change is said in a polite status line
// with the widget's name and its new place in words ("third of 8, half width, 3 rows tall"; on a phone just "third of
// 8") (4.1.3), can be undone (3.3.6), and focus returns to the control that made it (2.4.3). Storage is the app's:
// every change calls onLayoutChange.
import { type KeyboardEvent, type PointerEvent, type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../Button/Button'
import { Cluster } from '../Cluster/Cluster'
import { IconButton } from '../IconButton/IconButton'
import { ArrangeIcon, CheckIcon, EditIcon, GripIcon, PlusIcon, TrashIcon, UndoIcon } from '../internal/icons'
import { type Breakpoint, useContainerBreakpoint } from '../internal/layout'
import { Popover } from '../Popover/Popover'
import { StatusLine } from '../StatusLine/StatusLine'
import { cx, keyedTid, tid, type TestIdProps } from '../utils'
import { WidgetFrameContext } from '../Widget/context'
import { addItem, type Direction, type LayoutItem, moveInOrder, moveItem, moveStep, type PageLayout, removeItem, resizeItem, sortItems } from './layout'
import type { WidgetRegistry } from './registry'
import styles from './WidgetGrid.module.css'

export type LayoutChangeKind = 'move' | 'resize' | 'add' | 'remove' | 'undo' | 'reset'

export interface LayoutChange {
  readonly kind: LayoutChangeKind
  /** The widget instance changed (none for undo and reset). */
  readonly id?: string
  /** What happened, in words (also announced). */
  readonly message: string
}

export interface WidgetGridProps extends TestIdProps {
  /** The layout to show (the user's, or the default). Controlled: update it from onLayoutChange. */
  readonly layout: PageLayout
  /** The app's default for this page: Reset to default goes back to it. */
  readonly defaultLayout: PageLayout
  /** The widgets a layout can name, by type: what each is called and how it is drawn. */
  readonly registry: WidgetRegistry
  /** Called with the new layout on every change; the app stores it (P64). */
  readonly onLayoutChange?: (layout: PageLayout, change: LayoutChange) => void
  /** Controlled edit mode. */
  readonly isEditing?: boolean
  /** Called when edit mode starts or ends. */
  readonly onEditingChange?: (isEditing: boolean) => void
  /** Show the Edit layout button. @default true */
  readonly editable?: boolean
  /** The region's name. @default Widgets */
  readonly label?: string
}

type Metrics = { readonly col: number; readonly row: number; readonly gap: number }

interface Drag {
  readonly id: string
  readonly mode: 'move' | 'resize'
  readonly start: PageLayout
  readonly origin: LayoutItem
  readonly x: number
  readonly y: number
  readonly metrics: Metrics
}

const WORDS: Record<Direction, string> = { up: 'up', down: 'down', left: 'left', right: 'right' }
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const FRACTIONS: readonly [number, string][] = [[1, 'full width'], [3 / 4, 'three quarters wide'], [2 / 3, 'two thirds wide'], [1 / 2, 'half width'], [1 / 3, 'a third wide'], [1 / 4, 'a quarter wide']]

/** Columns a widget spans at a size class: its own width when expanded and up, scaled on medium, all on compact. */
function spanAt(layout: PageLayout, it: LayoutItem, bp: Breakpoint): { readonly span: number; readonly of: number } {
  const { compact: c, medium: m, expanded: e } = layout.columns
  if (bp === 'compact') return { span: c, of: c }
  if (bp === 'medium') return { span: Math.max(1, Math.min(m, Math.round((it.w * m) / e))), of: m }
  return { span: it.w, of: e }
}

/**
 * Where a widget is, in words a person uses: its place in reading order ("third of 8"), and, where widgets sit side by
 * side (medium and up), its size as a share of the width the user sees and a number of rows. Never grid coordinates.
 */
function place(layout: PageLayout, id: string, bp: Breakpoint): string {
  const items = sortItems(layout.items)
  const i = items.findIndex((x) => x.id === id)
  const it = items[i]
  if (!it) return ''
  const n = i + 1
  const where = `${ORDINALS[i] ?? `number ${n}`} of ${items.length}`
  if (bp === 'compact') return where
  const { span, of } = spanAt(layout, it, bp)
  const share = FRACTIONS.find(([f]) => Math.abs(span / of - f) < 0.01)?.[1] ?? `${span} of ${of} columns wide`
  return `${where}, ${share}, ${it.h} ${it.h === 1 ? 'row' : 'rows'} tall`
}

export function WidgetGrid({ layout, defaultLayout, registry, onLayoutChange, isEditing: editingProp, onEditingChange, editable = true, label = 'Widgets', testId }: WidgetGridProps) {
  const [editingState, setEditingState] = useState(false)
  const isEditing = editingProp ?? editingState
  const setEditing = (v: boolean) => {
    if (editingProp === undefined) setEditingState(v)
    onEditingChange?.(v)
  }
  const [undo, setUndo] = useState<readonly PageLayout[]>([])
  const [status, setStatus] = useState<{ readonly message: string; readonly n: number } | null>(null)
  const [preview, setPreview] = useState<PageLayout | null>(null)
  const drag = useRef<Drag | null>(null)
  const previewRef = useRef<PageLayout | null>(null)
  const dragStartOrder = useRef<readonly string[] | null>(null)
  const dragCleanup = useRef<(() => void) | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const focusNext = useRef<string | null>(null)
  const instructionsId = useId()
  const bp = useContainerBreakpoint(rootRef)
  const wide = bp !== 'compact' && bp !== 'medium'
  // On a phone widgets stack one per row at their own height: only their order means anything, so the Arrange menu
  // offers up and down through that order. The handle is a drag target, so it is drawn only where a drag can land.
  const compact = bp === 'compact'
  const anchor = (id: string) => (wide ? `${id}.handle` : `${id}.arrange`)
  const shown = preview ?? layout
  // DOM order is reading order, except during a drag: re-sorting mid-drag would move the dragged handle's node and
  // the browser would drop the pointer. The cells keep the drag-start order until the drop; their places update live.
  const ordered = useMemo(() => {
    if (!preview || !dragStartOrder.current) return sortItems(shown.items)
    const byId = new Map(shown.items.map((i) => [i.id, i]))
    return dragStartOrder.current.map((id) => byId.get(id)).filter((i): i is LayoutItem => Boolean(i))
  }, [shown, preview])
  const titleOf = (it: LayoutItem | undefined) => {
    if (!it) return ''
    const t = registry.get(it.type)
    if (!t) return it.type
    return t.label ? t.label({ ...(t.defaultConfig ?? {}), ...(it.config ?? {}) }) : t.title
  }
  // A cell's test ID is the grid's, then widget.<instance id>: the instance id is the layout's own stable key (the
  // layout schema validates it; never an index), appended by keyedTid, which checks it is on the scheme. Without a
  // testId nothing here renders a test ID.
  const cellTestIdOf = (id: string) => keyedTid(tid(testId, 'widget'), id)

  const say = useCallback((message: string) => setStatus((s) => ({ message, n: (s?.n ?? 0) + 1 })), [])

  const commit = (next: PageLayout, change: LayoutChange, focus?: string) => {
    setUndo((u) => [...u.slice(-49), layout])
    onLayoutChange?.(next, change)
    say(change.message)
    if (focus) focusNext.current = focus
  }

  useEffect(() => () => dragCleanup.current?.(), [])

  // Focus goes back to the control that made the change, found by test id after the re-render (P68).
  useLayoutEffect(() => {
    const target = focusNext.current
    if (!target) return
    focusNext.current = null
    const el = rootRef.current?.querySelector<HTMLElement>(`[data-focus-id="${CSS.escape(target)}"]`)
    const focusable = el?.matches('button, a, [tabindex]') ? el : el?.querySelector<HTMLElement>('button, a, [tabindex]')
    focusable?.focus()
  })

  const step = (id: string, dir: Direction, focus: string) => {
    const it = layout.items.find((i) => i.id === id)
    const next = compact && (dir === 'up' || dir === 'down') ? moveInOrder(layout, id, dir) : moveStep(layout, id, dir)
    if (!next) {
      say(`${titleOf(it)} can't move ${WORDS[dir]} any further.`)
      return
    }
    commit(next, { kind: 'move', id, message: `Moved ${titleOf(it)} ${WORDS[dir]}: now ${place(next, id, bp)}.` }, focus)
  }

  const resize = (id: string, dw: number, dh: number, focus: string) => {
    const it = layout.items.find((i) => i.id === id)
    if (!it) return
    const next = resizeItem(layout, id, { w: it.w + dw, h: it.h + dh }, registry)
    const what = dw > 0 ? 'wider' : dw < 0 ? 'narrower' : dh > 0 ? 'taller' : 'shorter'
    if (!next) {
      say(`${titleOf(it)} can't get any ${what}.`)
      return
    }
    commit(next, { kind: 'resize', id, message: `Made ${titleOf(it)} ${what}: now ${place(next, id, bp)}.` }, focus)
  }

  const remove = (id: string) => {
    const idx = ordered.findIndex((i) => i.id === id)
    const it = ordered[idx]
    const after = ordered[idx + 1] ?? ordered[idx - 1]
    commit(removeItem(layout, id), { kind: 'remove', id, message: `Removed ${titleOf(it)}. Undo brings it back.` }, after ? anchor(after.id) : 'add')
  }

  const add = (type: string) => {
    const { layout: next, id } = addItem(layout, type, registry)
    commit(next, { kind: 'add', id, message: `Added ${registry.get(type)?.title ?? type}: ${place(next, id, bp)}.` }, anchor(id))
  }

  const doUndo = () => {
    const prev = undo[undo.length - 1]
    if (!prev) {
      say('Nothing to undo.')
      return
    }
    setUndo((u) => u.slice(0, -1))
    onLayoutChange?.(prev, { kind: 'undo', message: 'Undone.' })
    say('Undone: the last change is reversed.')
    focusNext.current = 'undo'
  }

  const reset = () => {
    commit(defaultLayout, { kind: 'reset', message: 'Back to the default layout. Undo restores yours.' }, 'reset')
  }

  // ---- pointer drag (move and resize), wide grids only; the keyboard and the Arrange menu do the same everywhere ----
  const metrics = (): Metrics => {
    const grid = gridRef.current
    if (!grid) return { col: 1, row: 1, gap: 0 }
    const cs = getComputedStyle(grid)
    const gap = Number.parseFloat(cs.columnGap) || 0
    const cols = shown.columns.expanded
    const col = (grid.getBoundingClientRect().width - gap * (cols - 1)) / cols
    const row = Number.parseFloat(cs.getPropertyValue('--size-widget-row')) || 80
    return { col, row, gap }
  }
  const showPreview = (next: PageLayout | null) => {
    previewRef.current = next
    setPreview(next)
  }
  // The drag follows the pointer on the window (not the handle), so it survives the handle's cell moving under it.
  const onPointerDown = (e: PointerEvent<HTMLElement>, id: string, mode: 'move' | 'resize') => {
    if (!wide || e.button !== 0) return
    const origin = layout.items.find((i) => i.id === id)
    if (!origin) return
    e.preventDefault()
    drag.current = { id, mode, start: layout, origin, x: e.clientX, y: e.clientY, metrics: metrics() }
    dragStartOrder.current = sortItems(layout.items).map((i) => i.id)
    const move = (ev: globalThis.PointerEvent) => onPointerMove(ev.clientX, ev.clientY)
    const up = () => endDrag(false)
    const cancel = () => endDrag(true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    dragCleanup.current = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
    showPreview(layout)
  }
  const onPointerMove = (clientX: number, clientY: number) => {
    const d = drag.current
    if (!d) return
    const dx = Math.round((clientX - d.x) / (d.metrics.col + d.metrics.gap))
    const dy = Math.round((clientY - d.y) / (d.metrics.row + d.metrics.gap))
    const next = d.mode === 'move'
      ? moveItem(d.start, d.id, { x: d.origin.x + dx, y: d.origin.y + dy })
      : (resizeItem(d.start, d.id, { w: d.origin.w + dx, h: d.origin.h + dy }, registry) ?? d.start)
    showPreview(next)
  }
  const endDrag = (cancel: boolean) => {
    dragCleanup.current?.()
    dragCleanup.current = null
    const d = drag.current
    drag.current = null
    const next = previewRef.current
    dragStartOrder.current = null
    showPreview(null)
    if (!d || !next || cancel) {
      if (d && cancel) say(`Cancelled: ${titleOf(d.origin)} stays where it was.`)
      return
    }
    const before = d.start.items.find((i) => i.id === d.id)
    const after = next.items.find((i) => i.id === d.id)
    if (!after || !before || (before.x === after.x && before.y === after.y && before.w === after.w && before.h === after.h)) return
    const msg = d.mode === 'move' ? `Moved ${titleOf(after)}: now ${place(next, d.id, bp)}.` : `Resized ${titleOf(after)}: now ${place(next, d.id, bp)}.`
    commit(next, { kind: d.mode, id: d.id, message: msg }, `${d.id}.handle`)
  }

  const onHandleKey = (e: KeyboardEvent<HTMLButtonElement>, id: string) => {
    if (e.key === 'Escape' && drag.current) {
      e.preventDefault()
      endDrag(true)
      return
    }
    const dir: Direction | null = e.key === 'ArrowUp' ? 'up' : e.key === 'ArrowDown' ? 'down' : e.key === 'ArrowLeft' ? 'left' : e.key === 'ArrowRight' ? 'right' : null
    if (!dir) return
    e.preventDefault()
    const rtlFlip = getComputedStyle(e.currentTarget).direction === 'rtl' && (dir === 'left' || dir === 'right')
    const d: Direction = rtlFlip ? (dir === 'left' ? 'right' : 'left') : dir
    const focus = `${id}.handle`
    if (e.shiftKey) {
      if (d === 'left') resize(id, -1, 0, focus)
      else if (d === 'right') resize(id, 1, 0, focus)
      else if (d === 'up') resize(id, 0, -1, focus)
      else resize(id, 0, 1, focus)
    } else step(id, d, focus)
  }

  const controls = (it: LayoutItem): ReactNode => {
    const title = titleOf(it)
    const cellTestId = cellTestIdOf(it.id)
    // Each action's test ID is fixed here, not derived from its words (which a translation would change).
    const all: readonly [string, string | undefined, () => void][] = [
      ['Move up', tid(cellTestId, 'arrange.move-up'), () => step(it.id, 'up', `${it.id}.arrange`)],
      ['Move down', tid(cellTestId, 'arrange.move-down'), () => step(it.id, 'down', `${it.id}.arrange`)],
      ['Move left', tid(cellTestId, 'arrange.move-left'), () => step(it.id, 'left', `${it.id}.arrange`)],
      ['Move right', tid(cellTestId, 'arrange.move-right'), () => step(it.id, 'right', `${it.id}.arrange`)],
      ['Wider', tid(cellTestId, 'arrange.wider'), () => resize(it.id, 1, 0, `${it.id}.arrange`)],
      ['Narrower', tid(cellTestId, 'arrange.narrower'), () => resize(it.id, -1, 0, `${it.id}.arrange`)],
      ['Taller', tid(cellTestId, 'arrange.taller'), () => resize(it.id, 0, 1, `${it.id}.arrange`)],
      ['Shorter', tid(cellTestId, 'arrange.shorter'), () => resize(it.id, 0, -1, `${it.id}.arrange`)],
    ]
    const menu = compact ? all.slice(0, 2) : all
    return (
      <span className={styles.controls}>
        {wide ? (
        <button
          type="button"
          className={styles.handle}
          aria-label={`Move ${title}`}
          aria-describedby={instructionsId}
          data-testid={tid(cellTestId, 'handle')}
          data-focus-id={`${it.id}.handle`}
          onPointerDown={(e) => onPointerDown(e, it.id, 'move')}
          onKeyDown={(e) => onHandleKey(e, it.id)}
        >
          <GripIcon size={20} />
        </button>
        ) : null}
        <Popover
          label={`Arrange ${title}`}
          testId={tid(cellTestId, 'arrange-menu')}
          trigger={
            <span data-focus-id={`${it.id}.arrange`} className={styles.focusWrap}>
              <IconButton label={`Arrange ${title}`} icon={<ArrangeIcon size={18} />} variant="quiet" testId={tid(cellTestId, 'arrange')} />
            </span>
          }
        >
          {({ close }) => (
            <ul className={styles.menu} aria-label={`Arrange ${title}`}>
              {menu.map(([words, actionTestId, act]) => (
                <li key={words}>
                  <Button
                    variant="quiet"
                    fullWidth
                    testId={actionTestId}
                    onPress={() => {
                      close()
                      act()
                    }}
                  >
                    {words}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Popover>
        <span data-focus-id={`${it.id}.remove`} className={styles.focusWrap}>
          <IconButton label={`Remove ${title}`} icon={<TrashIcon size={18} />} variant="quiet" testId={tid(cellTestId, 'remove')} onPress={() => remove(it.id)} />
        </span>
      </span>
    )
  }

  const toolbar = isEditing ? (
    <Cluster gap="2" testId={tid(testId, 'toolbar')}>
      <Popover
        label="Add a widget"
        title="Add a widget"
        placement="bottom start"
        testId={tid(testId, 'add-menu')}
        trigger={
          <span data-focus-id="add" className={styles.focusWrap}>
            <Button icon={<PlusIcon size={18} />} testId={tid(testId, 'add')}>Add widget</Button>
          </span>
        }
      >
        {({ close }) => (
          <ul className={styles.menu} aria-label="Widgets you can add">
            {registry.list().map((t) => (
              <li key={t.id} className={styles.addItem}>
                <Button
                  variant="quiet"
                  fullWidth
                  testId={keyedTid(tid(testId, 'add'), t.id)}
                  onPress={() => {
                    close()
                    add(t.id)
                  }}
                >
                  {`Add ${t.title}`}
                </Button>
                <span className={styles.addNote}>{t.description}</span>
              </li>
            ))}
          </ul>
        )}
      </Popover>
      <span data-focus-id="undo" className={styles.focusWrap}>
        <Button icon={<UndoIcon size={18} />} onPress={doUndo} testId={tid(testId, 'undo')}>
          {undo.length ? `Undo (${undo.length})` : 'Undo'}
        </Button>
      </span>
      <span data-focus-id="reset" className={styles.focusWrap}>
        <Button onPress={reset} testId={tid(testId, 'reset')}>Reset to default</Button>
      </span>
      <span data-focus-id="done" className={styles.focusWrap}>
        <Button
          variant="primary"
          icon={<CheckIcon size={18} />}
          testId={tid(testId, 'done')}
          onPress={() => {
            setEditing(false)
            say('Finished editing the layout.')
            focusNext.current = 'edit'
          }}
        >
          Done
        </Button>
      </span>
    </Cluster>
  ) : editable ? (
    <Cluster gap="2" testId={tid(testId, 'toolbar')}>
      <span data-focus-id="edit" className={styles.focusWrap}>
        <Button
          variant="quiet"
          icon={<EditIcon size={18} />}
          testId={tid(testId, 'edit')}
          onPress={() => {
            setEditing(true)
            say('Editing the layout. Move, resize, add or remove widgets; Done when finished.')
          }}
        >
          Edit layout
        </Button>
      </span>
    </Cluster>
  ) : null

  return (
    <section ref={rootRef} className={styles.root} aria-label={label} data-testid={tid(testId)} data-state="idle" data-editing={isEditing || undefined} data-dragging={preview ? true : undefined} data-bp={bp}>
      {toolbar || isEditing ? (
        <div className={styles.bar}>
          {toolbar}
          <StatusLine message={status?.message} messageKey={status?.n} tone="neutral" testId={tid(testId, 'status')} />
        </div>
      ) : null}
      <p id={instructionsId} className={cx(styles.instructions, !isEditing && 'by-visually-hidden')} data-testid={tid(testId, 'instructions')}>
        {wide
          ? 'Drag a widget by its handle, or focus the handle and use the arrow keys; Shift with the arrows, or the corner grip, resizes. Each widget’s Arrange menu does the same with buttons.'
          : compact
            ? 'On a narrow screen widgets stack. Use a widget’s Arrange menu to move it up or down.'
            : 'Use a widget’s Arrange menu to move it or change its size.'}
      </p>
      <div
        ref={gridRef}
        className={styles.grid}
        data-bp={bp}
        data-columns={bp === 'compact' ? shown.columns.compact : bp === 'medium' ? shown.columns.medium : shown.columns.expanded}
        data-testid={tid(testId, 'grid')}
      >
        {ordered.map((it) => {
          const type = registry.get(it.type)
          const { span } = spanAt(shown, it, bp)
          // Compact cells take their content's height: a desktop row span would leave tall empty cards on a phone.
          const style = wide ? { gridColumn: `${it.x + 1} / span ${it.w}`, gridRow: `${it.y + 1} / span ${it.h}` } : compact ? { gridColumn: `span ${span}`, gridRow: 'auto' } : { gridColumn: `span ${span}`, gridRow: `span ${it.h}` }
          const dragging = preview !== null && drag.current?.id === it.id
          const cellTestId = cellTestIdOf(it.id)
          return (
            <div key={it.id} className={styles.cell} style={style} data-testid={cellTestId} data-key={it.id} data-type={it.type} data-state="idle" data-editing={isEditing || undefined} data-dragging={dragging || undefined}>
              <WidgetFrameContext.Provider value={{ testId: cellTestId, isEditing, editControls: isEditing ? controls(it) : undefined }}>
                {type ? type.render({ config: { ...(type.defaultConfig ?? {}), ...(it.config ?? {}) }, item: it, isEditing }) : <p className={styles.unknown}>{`Unknown widget type ${it.type}`}</p>}
              </WidgetFrameContext.Provider>
              {isEditing && wide ? (
                <span
                  className={styles.grip}
                  aria-hidden="true"
                  data-testid={tid(cellTestId, 'resize')}
                  onPointerDown={(e) => onPointerDown(e, it.id, 'resize')}
                />
              ) : null}
            </div>
          )
        })}
      </div>
    </section>
  )
}
