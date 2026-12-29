// side-by-side.mjs <npm script>...: runs npm scripts that do not depend on each other at the same time, three at most
// (a CI job has 4 cores and 8 GB). SIDE_BY_SIDE=1 runs them one after another.
//
// Each script's output is printed whole when it ends, so two never mix, then its time. Every script runs to its end even
// when another failed, so one run names every failure. Exit: 0 all passed; 1 one or more failed, or none was named.
import { spawn } from 'node:child_process'
import { isMain } from './is-main.mjs'

const LIMIT = 3

const npmRun = (name) =>
  new Promise((resolve) => {
    const out = []
    const child = spawn('npm', ['run', name], { stdio: ['ignore', 'pipe', 'pipe'] })
    child.stdout.on('data', (data) => out.push(data))
    child.stderr.on('data', (data) => out.push(data))
    child.on('error', (error) => resolve({ code: 1, output: String(error) }))
    child.on('close', (code) => resolve({ code: code ?? 1, output: Buffer.concat(out).toString() }))
  })

/** Runs every name, `limit` at a time in the order given, and resolves to the names that failed. */
export async function sideBySide(names, { limit = LIMIT, run = npmRun, print = console.log } = {}) {
  const queue = [...names]
  const failed = []
  const worker = async () => {
    for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
      const start = Date.now()
      const { code, output } = await run(name)
      if (code !== 0) failed.push(name)
      print(`${output.trimEnd()}\nside-by-side: ${name} ${code === 0 ? 'passed' : `FAILED (exit ${code})`} in ${Math.round((Date.now() - start) / 1000)} s`)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, names.length) }, worker))
  return failed
}

if (isMain(import.meta.url)) {
  const names = process.argv.slice(2)
  if (names.length === 0) {
    console.error('usage: node scripts/side-by-side.mjs <npm script>...')
    process.exit(1)
  }
  const failed = await sideBySide(names, { limit: Number(process.env.SIDE_BY_SIDE) || LIMIT })
  if (failed.length > 0) console.error(`side-by-side: failed: ${failed.join(', ')}`)
  process.exit(failed.length > 0 ? 1 : 0)
}
