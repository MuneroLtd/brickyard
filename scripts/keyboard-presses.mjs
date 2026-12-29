// keyboard-presses.mjs: which keys a component's test files press, so a key its meta.json declares (index.json →
// components[].keyboard) is a key some test presses (scripts/index-schema.test.mjs). It parses the test source with the
// TypeScript compiler (a hand tokenizer misreads the apostrophe in JSX text such as "Couldn't load this" or in a regular
// expression) and understands the calls Brickyard's tests press keys with:
//
//   user.keyboard('<keys>')          user-event's key syntax: {Enter}, [Space], {Shift>}{Tab}{/Shift}, plain characters
//   user.type(element, '<keys>')     the same syntax, after the element
//   user.tab() / user.tab({ shift: true })
//   fireEvent.keyDown(element, { key: '<key>', shiftKey: true, ... })
//
// Only a string literal counts: a press built from a variable or a condition is not read, so it never vouches for a
// key. Each press is a chord written as meta.json writes it: modifiers first in the order Control, Alt, Shift, Meta,
// joined by " + " ("Shift + Tab"), the space bar as "Space". Sources: testing-library.com/docs/user-event/keyboard
// (the key syntax), w3.org/TR/uievents-key (the key values).
import ts from 'typescript'

/** The modifiers a chord names, in the order it names them. */
export const MODIFIERS = ['Control', 'Alt', 'Shift', 'Meta']

/** A KeyboardEvent.code user-event accepts in [brackets], as the key value it presses (KeyA → a, Space → " "). */
function keyOfCode(code) {
  if (code === 'Space') return ' '
  const modifier = /^(Control|Alt|Shift|Meta)(Left|Right)$/.exec(code)
  if (modifier) return modifier[1]
  const letter = /^Key([A-Z])$/.exec(code)
  if (letter) return letter[1].toLowerCase()
  const digit = /^Digit([0-9])$/.exec(code)
  if (digit) return digit[1]
  return code
}

/** A chord's text: held modifiers in MODIFIERS order, then the key; the space bar is "Space". */
export function chord(key, held = []) {
  const name = key === ' ' ? 'Space' : key
  const mods = MODIFIERS.filter((m) => held.includes(m) && m !== name)
  return [...mods, name].join(' + ')
}

/** The chords one user-event key string presses ("{Shift>}{ArrowRight}{/Shift}" → ["Shift + ArrowRight"]). */
export function chordsOfKeyString(text) {
  const out = []
  const held = []
  let i = 0
  while (i < text.length) {
    const c = text[i]
    const pair = c === '{' || c === '[' ? text[i + 1] : undefined
    if (pair === c) {
      out.push(chord(c, held))
      i += 2
      continue
    }
    if (c === '{' || c === '[') {
      const close = text.indexOf(c === '{' ? '}' : ']', i + 1)
      if (close < 0) throw new Error(`unclosed ${c} in user-event key string "${text}"`)
      const body = text.slice(i + 1, close)
      i = close + 1
      const release = body.startsWith('/')
      const match = /^\/?([^>/]+?)(>\d*)?(\/)?$/.exec(body)
      if (!match) throw new Error(`unreadable key "${body}" in user-event key string "${text}"`)
      const key = c === '[' ? keyOfCode(match[1]) : match[1]
      if (release) {
        const at = held.indexOf(key)
        if (at >= 0) held.splice(at, 1)
        continue
      }
      if (MODIFIERS.includes(key)) {
        if (match[2] !== undefined && match[3] === undefined) held.push(key)
        continue
      }
      out.push(chord(key, held))
      continue
    }
    out.push(chord(c, held))
    i += 1
  }
  return out
}

/** The text of a string literal or a template with nothing interpolated, else undefined (a variable, a condition). */
function literal(node) {
  return node !== undefined && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : undefined
}

/** Whether an object literal sets `name: true`. */
function setsTrue(node, name) {
  return (
    node !== undefined &&
    ts.isObjectLiteralExpression(node) &&
    node.properties.some((p) => ts.isPropertyAssignment(p) && p.name.getText() === name && p.initializer.kind === ts.SyntaxKind.TrueKeyword)
  )
}

/**
 * Every chord a test file's source presses (a Set of chord texts such as "Enter", "Space", "Shift + Tab"). The source is
 * parsed as TSX with the TypeScript compiler, so a call inside a string, a comment, JSX text or a regular expression is
 * never read as a press.
 */
export function keysPressed(source) {
  const file = ts.createSourceFile('test.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const pressed = new Set()
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text
      const [first, second] = node.arguments
      if (method === 'keyboard') {
        const text = literal(first)
        if (text !== undefined) for (const c of chordsOfKeyString(text)) pressed.add(c)
      } else if (method === 'type') {
        const text = literal(second)
        if (text !== undefined) for (const c of chordsOfKeyString(text)) pressed.add(c)
      } else if (method === 'tab') {
        pressed.add(setsTrue(first, 'shift') ? 'Shift + Tab' : 'Tab')
      } else if (method === 'keyDown' && node.expression.expression.getText() === 'fireEvent' && second !== undefined && ts.isObjectLiteralExpression(second)) {
        const keyProp = second.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === 'key')
        const key = keyProp !== undefined && ts.isPropertyAssignment(keyProp) ? literal(keyProp.initializer) : undefined
        if (key !== undefined) {
          const held = [['ctrlKey', 'Control'], ['altKey', 'Alt'], ['shiftKey', 'Shift'], ['metaKey', 'Meta']].filter(([flag]) => setsTrue(second, flag)).map(([, name]) => name)
          pressed.add(chord(key, held))
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return pressed
}

/** "Printable characters" in meta.json: type-ahead, met by any one printable character pressed with no Control, Alt or Meta. */
export const TYPE_AHEAD = 'Printable characters'

/** The declared keys (meta.json keyboard[].key) that no press in `pressed` meets, each named once, in declared order. */
export function keysNeverPressed(declared, pressed) {
  const typed = [...pressed].some((c) => /^(?:Shift \+ )?.$/u.test(c))
  const missing = declared.filter((key) => (key === TYPE_AHEAD ? !typed : !pressed.has(key)))
  return [...new Set(missing)]
}
