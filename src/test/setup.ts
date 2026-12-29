import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { installTestKit } from '../test-kit'

// Every test's users stop when it ends, and the moment it times out (setupUser, @munero/brickyard/test-kit).
installTestKit()

// The Node-side tests (the lint plugin's, `// @vitest-environment node`) run this file too, with no document.
const hasDom = typeof window !== 'undefined'

afterEach(() => {
  cleanup()
  if (!hasDom) return
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-by-theme')
  document.documentElement.removeAttribute('data-density')
  document.documentElement.removeAttribute('data-test-mode')
  document.documentElement.removeAttribute('data-reduce-motion')
  document.documentElement.removeAttribute('dir')
})

// jsdom lacks these; React Aria and our components feature-detect them.
if (hasDom && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList
}

// jsdom does no layout, so it cannot scroll (AppNav brings a focused rail link into view).
if (hasDom && !Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => undefined
