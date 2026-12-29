// @vitest-environment node
// prefer-component through ESLint's RuleTester: each raw control names the component that replaces it, and an element
// that no component replaces is left alone.
import { preferComponent } from './preferComponent'
import { ruleTester, screen } from '../test/ruleTester'

const instead = (raw: string, name: string) => [{ messageId: 'use', data: { raw, use: name } }]

ruleTester.run('prefer-component', preferComponent, {
  valid: [
    { code: screen('<Button>Save</Button>') },
    { code: screen('<Select label="Size" options={sizes} />') },
    { code: screen('<input type="hidden" name="token" value={token} />') },
    { code: screen('<input type="color" />') },
    { code: screen("<input type={'hidden'} />") },
    { code: screen('<a href="/help">Help</a>') },
    { code: screen('<Prose><table><tbody /></table></Prose>') },
    { code: screen('<Prose><div><table /></div></Prose>') },
    { code: screen('<motion.button />') },
    { code: 'export const tags = { button: 1, input: 2 }' },
  ],
  invalid: [
    { code: screen('<button onClick={save}>Save</button>'), errors: instead('button', 'Button, or IconButton for an icon alone') },
    { code: screen('<select />'), errors: instead('select', 'Select, or Combobox for a long list') },
    { code: screen('<textarea />'), errors: instead('textarea', 'TextField with multiline') },
    { code: screen('<dialog open />'), errors: instead('dialog', 'Dialog, or Drawer for detail beside a list') },
    { code: screen('<table />'), errors: instead('table', 'Table, or DataTable to sort or select its rows') },
    { code: screen('<Prose><button /></Prose>'), errors: instead('button', 'Button, or IconButton for an icon alone') },
    { code: screen('<input />'), errors: instead('input', 'TextField') },
    { code: screen('<input type="checkbox" />'), errors: instead('input', 'Checkbox, or Switch for a setting that acts at once') },
    { code: screen('<input type={"radio"} />'), errors: instead('input', 'RadioGroup') },
    { code: screen('<input type="number" />'), errors: instead('input', 'NumberField') },
    { code: screen('<input type="range" />'), errors: instead('input', 'Slider') },
    { code: screen('<input type="search" />'), errors: instead('input', 'SearchField') },
    { code: screen('<input type="password" />'), errors: instead('input', 'SecretField') },
    { code: screen('<input type="file" />'), errors: instead('input', 'FileField') },
    { code: screen('<input type="email" />'), errors: instead('input', 'TextField with type="email"') },
    { code: screen('<input type="date" />'), errors: instead('input', 'DateTimeField with granularity="day"') },
    { code: screen('<input type="submit" />'), errors: instead('input', 'Button with type="submit"') },
    { code: screen('<input type="constructor" />'), errors: instead('input', 'TextField') },
    { code: screen('<input type={kind} />'), errors: [{ messageId: 'use' }] },
    { code: screen('<input {...props} />'), errors: [{ messageId: 'use' }] },
  ],
})
