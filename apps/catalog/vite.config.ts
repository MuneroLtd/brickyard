// The catalogue builds against Brickyard's source (the package's src/), so it always shows what is in this repo.
// base './' keeps every URL relative: it is served from https://brickyard.munero.co.uk/catalogue/.
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { lookPlugin } from '../site/look-before-paint'
import { sourceAliases } from '../source-aliases'

const root = path.resolve(import.meta.dirname, '../..')

export default defineConfig({
  base: './',
  plugins: [react(), lookPlugin()],
  resolve: { alias: sourceAliases(root) },
  css: {
    modules: {
      generateScopedName: (name, filename) => `by-${path.basename(filename).replace(/\.module\.css$/, '')}-${name}`,
    },
  },
  // The package's CSS uses :dir(), which Vite's default target rewrites to a list of right-to-left languages: a page
  // with dir="rtl" and no such language would then keep its left-to-right rules. Chrome and Edge have it from 120.
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0, cssTarget: ['chrome120', 'edge120', 'firefox114', 'safari16.4'] },
  server: { fs: { allow: [root] }, port: 5199 },
})
