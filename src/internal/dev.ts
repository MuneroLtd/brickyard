// Development-only checks. The bundler that builds the app replaces `process.env.NODE_ENV` (Vite, webpack, Next.js and
// esbuild all do, because React's own entry point reads it), so a check behind this runs in the app's dev server and
// tests and is folded away in its production build. Vite's library mode leaves `process.env` unreplaced for exactly
// this reason (https://vite.dev/guide/build#library-mode), so the published build keeps the expression for the app's
// bundler. Where nothing replaces it and there is no `process` (a page loading the module as is), the checks are off.
declare const process: { readonly env: { readonly NODE_ENV?: string } }

/** True outside a production build. */
export function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== 'production'
  } catch {
    return false
  }
}
