import { afterEach, beforeEach } from 'vitest'

/** The site as a window of 600 px or more shows it: jsdom loads no page CSS, so the rule of Shell.module.css that hides
 * the phone's tab bar there is set by hand. Without it a page holds the menu twice, which no window shows. */
export function asWideWindow(): void {
  const style = document.createElement('style')
  style.textContent = '[data-testid="site.shell.nav"] { display: none }'
  beforeEach(() => {
    document.head.append(style)
  })
  afterEach(() => {
    style.remove()
  })
}
