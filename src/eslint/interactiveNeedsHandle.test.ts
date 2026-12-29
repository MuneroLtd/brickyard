// @vitest-environment node
// interactive-needs-handle through ESLint's RuleTester, watched failing on the fault it exists for: an interactive
// component (its index's measured root role is a widget role) rendered with neither an accessible name nor a testId.
// Brickyard's own components come from its index.json; an app's folder, registered by the option, from the app's own
// index, kept as a list or keyed by name.
import { describe, expect, it } from 'vitest'
import { INTERACTIVE_ROLES, interactiveNeedsHandle, readIndex } from './interactiveNeedsHandle'
import { ruleTester, screen } from '../test/ruleTester'

const list = [{ folders: [{ from: '@/shared/ui', index: 'src/test/fixtures/app-index-list.json' }] }]
const keyed = [{ folders: [{ from: '@/ui', index: 'src/test/fixtures/app-index-keyed.json' }] }]
const icon = "import { IconButton } from '@munero/brickyard/IconButton'"
const link = "import { Link } from '@munero/brickyard/Link'"

describe('reading an index', () => {
  it("reads Brickyard's own index: Button's root is a button, Card's is not interactive", () => {
    const roles = readIndex(undefined)
    expect(roles.Button).toContain('button')
    expect(roles.Card?.some((role: string) => INTERACTIVE_ROLES.has(role))).toBe(false)
  })

  it("reads an app's index kept as a list or keyed by name", () => {
    expect(readIndex('src/test/fixtures/app-index-list.json')).toEqual({ SaveButton: ['button'], Panel: ['generic'] })
    expect(readIndex('src/test/fixtures/app-index-keyed.json')).toEqual({ Toggle: ['switch'], Note: ['note'] })
  })

  it('names the file it cannot read', () => {
    expect(() => readIndex('src/test/fixtures/missing-index.json')).toThrow(/interactive-needs-handle: cannot read .*missing-index\.json/)
  })
})

ruleTester.run('interactive-needs-handle', interactiveNeedsHandle, {
  valid: [
    { code: screen('<Button>Save profile</Button>') },
    { code: screen('<Button>{pending ? "Saving" : "Save"}</Button>') },
    { code: screen('<Button testId="settings.profile.close"><CloseIcon /></Button>') },
    { code: screen('<Button aria-label="Close"><CloseIcon /></Button>') },
    { code: screen('<Button aria-labelledby="close-label"><CloseIcon /></Button>') },
    { code: screen('<IconButton label="Close" icon={<CloseIcon />} />', icon) },
    { code: screen('<Button {...props}><CloseIcon /></Button>') },
    { code: screen('<Action>Save profile</Action>', "import { Button as Action } from '@munero/brickyard/Button'") },
    { code: screen('<Button>Save</Button>', "import { Button } from '@munero/brickyard'") },
    { code: screen('<Card title="Profile"><p /></Card>', "import { Card } from '@munero/brickyard/Card'") },
    { code: screen('<Row />', "import { Row } from '@munero/brickyard'") },
    { code: screen('<PopoverSection />', "import { PopoverSection } from '@munero/brickyard/Popover'") },
    { code: screen('<Button><CloseIcon /></Button>', "import { Button } from 'somewhere-else'") },
    { code: screen('<button><CloseIcon /></button>') },
    { code: screen('<SaveButton>Save</SaveButton>', "import { SaveButton } from '@/shared/ui/SaveButton'"), options: list },
    { code: screen('<Panel />', "import { Panel } from '@/shared/ui/Panel'"), options: list },
    { code: screen('<Note />', "import { Note } from '@/ui/Note'"), options: keyed },
    { code: screen('<Toggle label="Wi-Fi" />', "import { Toggle } from '@/ui/Toggle'"), options: keyed },
  ],
  invalid: [
    { code: screen('<Button><CloseIcon /></Button>'), errors: [{ messageId: 'noHandle', data: { name: 'Button', role: 'button' } }] },
    { code: screen('<Button />'), errors: [{ messageId: 'noHandle', data: { name: 'Button', role: 'button' } }] },
    { code: screen('<Button>   </Button>'), errors: [{ messageId: 'noHandle', data: { name: 'Button', role: 'button' } }] },
    { code: screen('<Action><CloseIcon /></Action>', "import { Button as Action } from '@munero/brickyard/Button'"), errors: [{ messageId: 'noHandle', data: { name: 'Button', role: 'button' } }] },
    { code: screen('<Button><CloseIcon /></Button>', "import { Button } from '@munero/brickyard'"), errors: [{ messageId: 'noHandle', data: { name: 'Button', role: 'button' } }] },
    { code: screen('<IconButton icon={<CloseIcon />} />', icon), errors: [{ messageId: 'noHandle', data: { name: 'IconButton', role: 'button' } }] },
    { code: screen('<Link href="/profile"><Icon /></Link>', link), errors: [{ messageId: 'noHandle', data: { name: 'Link', role: 'link' } }] },
    { code: screen('<SaveButton><Icon /></SaveButton>', "import { SaveButton } from '@/shared/ui/SaveButton'"), options: list, errors: [{ messageId: 'noHandle', data: { name: 'SaveButton', role: 'button' } }] },
    { code: screen('<SaveButton />', "import { SaveButton } from '@/shared/ui'"), options: list, errors: [{ messageId: 'noHandle', data: { name: 'SaveButton', role: 'button' } }] },
    { code: screen('<Toggle />', "import { Toggle } from '@/ui/Toggle'"), options: keyed, errors: [{ messageId: 'noHandle', data: { name: 'Toggle', role: 'switch' } }] },
  ],
})
