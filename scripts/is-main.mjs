// is-main.mjs: isMain(import.meta.url) says whether the calling module is the script node was started with, so a CLI in
// scripts/ runs its command only then and stays importable by its tests. Node resolves symlinks for the main module's
// import.meta.url (a file: URL, a space percent-encoded) but leaves process.argv[1] as typed, so both sides are compared
// as resolved file URLs: a checkout whose path has a space, or one reached through a symlink, still runs its command.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/** @param {string} moduleUrl the caller's import.meta.url */
export function isMain(moduleUrl) {
  const started = process.argv[1]
  if (started === undefined) return false
  const file = path.resolve(started)
  // A start path that is no file (node -e, a runner's virtual entry) cannot be this module.
  if (!fs.existsSync(file)) return false
  return moduleUrl === pathToFileURL(fs.realpathSync(file)).href
}
