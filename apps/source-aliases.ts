// The aliases that build an app against Brickyard's source (src/), not the published dist/: the catalogue's and the
// landing page's Vite configs, and Vitest, which renders the landing page for the copy check (scripts/check-copy.test.mjs).
import path from 'node:path'
import type { Alias } from 'vite'

/** @param root the repository root */
export function sourceAliases(root: string): Alias[] {
  return [
    { find: '@munero/brickyard/styles.css', replacement: path.join(root, 'src/styles/base.css') },
    { find: '@munero/brickyard/index.json', replacement: path.join(root, 'index.json') },
    { find: /^@munero\/brickyard\/(.+)$/, replacement: path.join(root, 'src/$1') },
    { find: '@munero/brickyard', replacement: path.join(root, 'src/index.ts') },
  ]
}
