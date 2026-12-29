#!/usr/bin/env node
// npx @munero/brickyard theme <theme.tokens.json> [stylesheet.css]: checks an app's own theme and writes its stylesheet. The
// package's command (docs/THEMING.md → Making a theme). The checks are the ones the shipped themes pass: every token
// set and readable, targets of at least 44 px, fluid type that zoom still enlarges, and AAA contrast on every pair in
// light and dark. A theme with a problem writes nothing and exits 1, naming each token, what is wrong and what to do.
import path from 'node:path'
import { parseArgs } from 'node:util'
import { buildTheme, COMMAND, writeStylesheet } from './theme-lib.mjs'

const USAGE = `Usage: ${COMMAND} <theme.tokens.json> [stylesheet.css]

Checks a theme file and writes its stylesheet: the second path, or the theme's
name beside it (harbour.tokens.json writes harbour.css).

To start a theme, copy node_modules/@munero/brickyard/themes/munero.tokens.json.
Guide: https://brickyard.munero.co.uk/docs/theming/
`

function readArgs() {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { help: { type: 'boolean', short: 'h' } } })
    return { help: values.help === true, paths: positionals }
  } catch (error) {
    return { help: false, paths: [], error: error.message }
  }
}

function main() {
  const { help, paths, error } = readArgs()
  if (help) {
    process.stdout.write(USAGE)
    return 0
  }
  const [command, themeFile, out = themeFile?.replace(/(?:\.tokens)?\.json$/, '.css')] = paths
  if (error || command !== 'theme' || paths.length < 2 || paths.length > 3) {
    process.stderr.write(`${error ? `${error}\n\n` : ''}${USAGE}`)
    return 2
  }
  if (!out.endsWith('.css')) {
    process.stderr.write(`The stylesheet's name must end in .css, not "${out}".\n\n${USAGE}`)
    return 2
  }

  const { problems, css, info } = buildTheme(themeFile, out)
  const report = (list) => list.map((p) => `${p.where}\n  ${p.where === themeFile || p.where === out ? 'It' : 'This'} ${p.what}\n  ${p.fix}\n\n`).join('')
  if (problems.length > 0) {
    process.stderr.write(`${report(problems)}${themeFile}: ${problems.length} problem${problems.length === 1 ? '' : 's'}. No stylesheet written.\n`)
    return 1
  }
  const stopped = writeStylesheet(out, css, themeFile)
  if (stopped) {
    process.stderr.write(`${report([stopped])}${themeFile} passes its checks. No stylesheet written.\n`)
    return 1
  }

  const { medium, expanded, large, xlarge } = info.breakpoints
  process.stdout.write(`${themeFile} passes: every token, 44 px targets, fluid type, and AAA contrast in light and dark.
Wrote ${out}

Import it after the library's stylesheet:
  import '@munero/brickyard/styles.css'
  import './${path.basename(out)}'

Give the theme to BrickyardProvider:
  const themes = [
    { id: '${info.id}', label: '${info.label.replace(/['\\]/g, '\\$&')}', breakpoints: { medium: ${medium}, expanded: ${expanded}, large: ${large}, xlarge: ${xlarge} } },
  ]
  <BrickyardProvider theme="${info.id}" themes={themes}>
`)
  return 0
}

process.exitCode = main()
