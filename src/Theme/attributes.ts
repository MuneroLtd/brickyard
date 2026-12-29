// Apart from context.ts, which runs only in a browser: a server component can write these on its own <html>.
import type { ThemeState } from './context'

/** The data attributes that apply a theme state to an element (theme CSS is scoped to them). */
export function themeAttributes(state: ThemeState): Record<string, string | undefined> {
  return {
    'data-by-theme': state.theme,
    'data-theme': state.colorScheme === 'system' ? undefined : state.colorScheme,
    'data-density': state.density === 'compact' ? 'compact' : undefined,
  }
}
