// @vitest-environment node
// testid-scheme through ESLint's RuleTester, watched failing on each fault it exists for: a test ID off the scheme or
// off the configured segment count, and one built from a data value, an index, translated text or a part held in a
// variable. The valid cases are the forms Brickyard's own components and apps write.
import { testidScheme } from './testidScheme'
import { component, ruleTester, screen } from '../test/ruleTester'

const three = [{ segments: 3 }]
const twoToThree = [{ segments: { max: 3 } }]

ruleTester.run('testid-scheme', testidScheme, {
  valid: [
    { code: screen('<Button testId="settings.profile.save">Save</Button>') },
    { code: screen('<section data-testid="settings.profile" />') },
    { code: screen('<Button testId={"settings.profile.save"}>Save</Button>') },
    { code: screen('<Button testId={undefined}>Save</Button>') },
    { code: screen('<Button testId={editing ? "demo.mini-edit" : "demo.mini"}>Save</Button>') },
    { code: component('<input data-testid={`${testId}.input`} />') },
    { code: component('<Hint testId={`${testId}.error-hint`} />') },
    { code: component('<Menu testId={`${testId}.add.menu`} />') },
    { code: component('<Button testId={testId} />') },
    { code: component('<Card testId={cardTestId} />', 'cardTestId') },
    { code: component('<Card testId={frame.testId} />', 'frame') },
    { code: component('<Card testId={frame?.testId} />', 'frame') },
    { code: component('<Card testId={`${frame.testId}.card`} />', 'frame') },
    { code: component('<div data-testid={tid(testId)} />') },
    { code: component("<Button testId={tid(testId, 'save')} />") },
    { code: component("<Menu testId={tid(testId, 'add.menu')} />") },
    { code: component("<p data-testid={tid(testId, isBusy ? 'loading' : 'empty')} />", 'testId, isBusy') },
    { code: component("<Card testId={testId ?? tid(frame.testId, 'card')} />", 'testId, frame') },
    { code: component('<Card testId={testId && `${testId}.card`} />') },
    { code: component("<Skeleton testId={tid(cardTestId, 'skeleton')} />", 'cardTestId') },
    { code: component("<div data-testid={keyedTid(tid(testId, 'widget'), item.id)} />", 'testId, item') },
    { code: component("<IconButton testId={tid(keyedTid(tid(testId, 'widget'), item.id), 'remove')} />", 'testId, item') },
    { code: component("<section data-testid={keyedTid('catalog', id)} />", 'id') },
    { code: component("<div data-testid={tid(keyedTid('catalog', id), 'stage')} />", 'id') },
    { code: component("<div data-testid={tid('catalog.keymap', 'status')} />", 'id') },
    { code: '<div id={item.name} data-key={item.id} />' },
    { code: screen('<Button testId="orders.page.container">Save</Button>'), options: three },
    { code: component("<div data-testid={tid(testId, 'title')} />"), options: three },
    { code: component('<div data-testid={`${testId}.frame.main`} />'), options: three },
    { code: screen('<Button testId="orders.page">Save</Button>'), options: twoToThree },
    { code: screen('<Button testId="orders.page.container">Save</Button>'), options: twoToThree },
  ],
  invalid: [
    { code: screen('<Button testId="Save">Save</Button>'), errors: [{ messageId: 'offScheme', data: { value: 'Save', count: '2 segments or more' } }] },
    { code: screen('<Button testId="settings">Save</Button>'), errors: [{ messageId: 'offScheme' }] },
    { code: screen('<li data-testid="orders.card.42" />'), errors: [{ messageId: 'offScheme' }] },
    { code: screen('<li data-testid="settings.Profile" />'), errors: [{ messageId: 'offScheme' }] },
    { code: screen('<li data-testid />'), errors: [{ messageId: 'offScheme', data: { value: 'true', count: '2 segments or more' } }] },
    { code: screen('<Button testId={editing ? "demo.mini" : "Demo"}>Save</Button>'), errors: [{ messageId: 'offScheme', data: { value: 'Demo', count: '2 segments or more' } }] },
    { code: screen('<Button testId="orders.page">Save</Button>'), options: three, errors: [{ messageId: 'offScheme', data: { value: 'orders.page', count: 'exactly 3 segments' } }] },
    { code: screen('<Button testId="orders.page.container.save">Save</Button>'), options: three, errors: [{ messageId: 'offScheme' }] },
    { code: screen('<Button testId="orders.page.container.save">Save</Button>'), options: twoToThree, errors: [{ messageId: 'offScheme', data: { value: 'orders.page.container.save', count: '2 to 3 segments' } }] },
    { code: component("<div data-testid={tid('catalog', 'status')} />"), errors: [{ messageId: 'offScheme', data: { value: 'catalog', count: '2 segments or more' } }] },
    { code: component('<li data-testid={`row-${index}`} />', 'index'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={item.name} />', 'item'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={id} />', 'id'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={label} />', 'label'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component("<Skeleton testId={tid(id, 'skeleton')} />", 'id'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<Card testId={`${id}.card`} />', 'id'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<Card testId={frame.label} />', 'frame'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<Card testId={frame[key]} />', 'frame, key'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={keyedTid(base, item.id)} />', 'base, item'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component("<Button testId={t('save')} />", 't'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={`${testId}.${part}`} />', 'testId, part'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={`${testId}.Item`} />'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={`${testId}.row-${i}`} />', 'testId, i'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={`${testId}`} />'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={tid(testId, key)} />', 'testId, key'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component("<li data-testid={tid(item.name, 'row')} />", 'item'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component("<li data-testid={tid(testId, 'Row')} />"), errors: [{ messageId: 'notFromTestId' }] },
    { code: component("<li data-testid={tid(testId, 'row', 'extra')} />"), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<section data-testid={`catalog.${id}`} />', 'id'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={String(n)} />', 'n'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={keyedTid(item.name, item.id)} />', 'item'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component("<li data-testid={keyedTid(testId, 'Row')} />"), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={keyedTid(testId)} />'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component("<li data-testid={open && 'menu.open.list'} />", 'open'), errors: [{ messageId: 'notFromTestId' }] },
  ],
})

// tid('<literal root>', '<part>') is an ID written whole, so the segment count holds for the finished ID, root and part.
ruleTester.run('testid-scheme: tid with a literal root counts the finished ID', testidScheme, {
  valid: [
    { code: component("<div data-testid={tid('checkout.form', 'save')} />"), options: three },
    { code: component("<div data-testid={tid('checkout.form', busy ? 'saving' : 'save')} />", 'busy'), options: three },
    { code: component("<div data-testid={tid('checkout.form.panel')} />"), options: three },
    { code: component("<div data-testid={tid('checkout.form', 'save')} />") },
  ],
  invalid: [
    { code: component("<div data-testid={tid('a.b.c', 'd')} />"), options: three, errors: [{ messageId: 'offScheme', data: { value: 'a.b.c.d', count: 'exactly 3 segments' } }] },
    { code: component("<div data-testid={tid('checkout.form')} />"), options: three, errors: [{ messageId: 'offScheme', data: { value: 'checkout.form', count: 'exactly 3 segments' } }] },
    { code: component("<div data-testid={tid('checkout.form', busy ? 'saving.now' : 'save')} />", 'busy'), options: three, errors: [{ messageId: 'offScheme', data: { value: 'checkout.form.saving.now', count: 'exactly 3 segments' } }] },
    { code: component("<div data-testid={tid('checkout', 'save')} />"), options: three, errors: [{ messageId: 'offScheme', data: { value: 'checkout', count: 'exactly 3 segments' } }] },
  ],
})

// TypeScript's wrappers (a non-null assertion, as, satisfies) change only the type: the value inside is judged. An
// angle-bracket assertion (<string>testId) cannot be written in a .tsx file, so it has no case here.
ruleTester.run('testid-scheme: a TypeScript wrapper is judged by the value inside it', testidScheme, {
  valid: [
    { code: component('<Card testId={frame.testId!} />', 'frame') },
    { code: component("<Card testId={tid(testId as string, 'card')} />") },
    { code: component('<Card testId={cardTestId satisfies string | undefined} />', 'cardTestId') },
    { code: component('<Card testId={(testId as string)!} />') },
    { code: component('<Card testId={"orders.page.save" as const} />') },
    { code: component("<Card testId={tid(testId, 'save' as const)} />") },
  ],
  invalid: [
    { code: component('<li data-testid={item.name!} />', 'item'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={item.name as string} />', 'item'), errors: [{ messageId: 'notFromTestId' }] },
    { code: component('<li data-testid={"Save" as const} />'), errors: [{ messageId: 'offScheme', data: { value: 'Save', count: '2 segments or more' } }] },
  ],
})

// A template string with no expression is a string written whole: it is judged as one, not refused as built.
ruleTester.run('testid-scheme: a template with no expression is a whole ID', testidScheme, {
  valid: [
    { code: screen('<Button testId={`settings.profile.save`}>Save</Button>') },
    { code: component("<div data-testid={tid(`orders.page`, `save`)} />"), options: three },
  ],
  invalid: [
    { code: screen('<Button testId={`Save`}>Save</Button>'), errors: [{ messageId: 'offScheme', data: { value: 'Save', count: '2 segments or more' } }] },
    { code: screen('<Button testId={`orders.page`}>Save</Button>'), options: three, errors: [{ messageId: 'offScheme', data: { value: 'orders.page', count: 'exactly 3 segments' } }] },
    { code: component('<li data-testid={keyedTid(testId, `Row`)} />'), errors: [{ messageId: 'notFromTestId' }] },
  ],
})

// A literal key passes as keyedTid takes it at run time: anything a registry or layout id may be, which it escapes.
ruleTester.run('testid-scheme: a keyedTid literal key is judged as keyedTid takes it', testidScheme, {
  valid: [
    { code: component("<li data-testid={keyedTid(tid(testId, 'add'), '2fa.status')} />") },
    { code: component("<li data-testid={keyedTid(tid(testId, 'widget'), '24h')} />") },
  ],
  invalid: [
    { code: component("<li data-testid={keyedTid(testId, 'two words')} />"), errors: [{ messageId: 'notFromTestId' }] },
    { code: component("<li data-testid={keyedTid(testId, '.status')} />"), errors: [{ messageId: 'notFromTestId' }] },
  ],
})
