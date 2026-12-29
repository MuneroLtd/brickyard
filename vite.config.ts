// Library build: one entry point per component (src/<Name>/index.ts) plus the barrel (src/index.ts), so apps
// import only what they use. Each module keeps a file of its own, so "use client" stays on the modules that carry it
// (scripts/check-use-client.mjs) and plain data beside them can be read by a server component; a shared chunk would lose
// the directive or spread it. Each file imports its own CSS (vite-plugin-lib-inject-css), so a component's
// styles arrive with it in any bundler; base styles (layers, fonts, the theme) are dist/styles.css.
import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { libInjectCss } from 'vite-plugin-lib-inject-css'

const src = path.resolve(import.meta.dirname, 'src')
const components = fs
  .readdirSync(src, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^[A-Z]/.test(d.name) && fs.existsSync(path.join(src, d.name, 'index.ts')))
  .map((d) => d.name)
// Entry points that are not components: the testability base an app's own components use (@munero/brickyard/testing),
// a schema for a Form (@munero/brickyard/formSchema),
// the component index kit an app's index test runs (@munero/brickyard/component-index; test runners only), the test
// kit an app's Vitest setup installs (@munero/brickyard/test-kit; Vitest only), and the lint plugin an app's ESLint
// config loads (@munero/brickyard/eslint; Node only, inside ESLint).
const helpers = ['testing', 'formSchema', 'component-index', 'test-kit', 'eslint']

export default defineConfig({
  plugins: [react(), libInjectCss()],
  css: {
    modules: {
      // Readable, stable class names: by-<Component>-<class>, so a DOM snapshot tells an agent what it is looking at.
      generateScopedName: (name, filename) => `by-${path.basename(filename).replace(/\.module\.css$/, '')}-${name}`,
    },
  },
  build: {
    lib: {
      entry: Object.fromEntries([['index', path.join(src, 'index.ts')], ...[...components, ...helpers].map((c) => [c, path.join(src, c, 'index.ts')])]),
      formats: ['es'],
    },
    cssCodeSplit: true,
    assetsInlineLimit: 0,
    sourcemap: true,
    minify: false,
    rollupOptions: {
      external: [/^node:/, /^eslint($|\/)/, /^vitest($|\/)/, /^react($|\/)/, /^react-dom($|\/)/, /^react-aria-components($|\/)/, /^@react-aria\//, /^@react-stately\//, /^@internationalized\//, /^@testing-library\//, /^typescript$/],
      output: {
        // The maps name the source files, which ship beside them, and do not hold a second copy.
        sourcemapExcludeSources: true,
        preserveModules: true,
        preserveModulesRoot: 'src',
        // Everything that is not an entry point is in modules/, which package.json's exports close to apps.
        entryFileNames: (chunk) => (chunk.isEntry ? '[name].js' : 'modules/[name].js'),
        // Button.css, never Button.module.css: Next.js would rename the classes of a file with that name a second time,
        // and the component would have no styles.
        assetFileNames: (asset) => `assets/${path.basename(asset.names[0] ?? 'asset').replace(/\.module\.css$/, '.css')}`,
      },
    },
  },
})
