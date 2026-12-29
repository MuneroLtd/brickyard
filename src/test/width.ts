// jsdom has no layout: every element measures 0 wide. withWidth(px) makes getBoundingClientRect and offsetWidth report that width,
// so components that pick a size class from their own width (Grid, AppShell, WidgetGrid) can be tested per class.
import { afterEach, vi } from 'vitest'

export function withWidth(width: number): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: 400, width, height: 400, toJSON: () => ({}) }) as DOMRect,
  )
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(width)
}

afterEach(() => {
  vi.restoreAllMocks()
})
