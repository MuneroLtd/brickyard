// More of the set, as two finished screens: a film being reviewed, in the page's theme, and a café order in the other
// shipped theme. Each names what it is made of, and each name goes to that component's page.
import { type ReactNode, useState } from 'react'
import { Avatar } from '@munero/brickyard/Avatar'
import { Button } from '@munero/brickyard/Button'
import { ChapterList } from '@munero/brickyard/ChapterList'
import { Disclosure } from '@munero/brickyard/Disclosure'
import { Figure } from '@munero/brickyard/Figure'
import { KeyValue } from '@munero/brickyard/KeyValue'
import { Notice } from '@munero/brickyard/Notice'
import { RadioGroup } from '@munero/brickyard/RadioGroup'
import { Row, RowList } from '@munero/brickyard/RowList'
import { Slider } from '@munero/brickyard/Slider'
import { Tabs } from '@munero/brickyard/Tabs'
import { Tag } from '@munero/brickyard/Tag'
import { TagGroup } from '@munero/brickyard/TagGroup'
import { Theme } from '@munero/brickyard/Theme'
import styles from './AtWork.module.css'
import { PICTURES } from './pictures'

const CHAPTERS = [
  { id: 'quay', label: 'Leaving the quay', start: 0, end: 48, thumbnail: PICTURES.quay, markers: [{ label: 'approved', tone: 'success' }], alt: 'The ferry beside a quay at sunset.' },
  { id: 'lighthouse', label: 'Past the lighthouse', start: 48, end: 95, thumbnail: PICTURES.lighthouse, markers: [{ label: 'retake', tone: 'warning' }], alt: 'The ferry passing a red and white lighthouse.' },
  { id: 'water', label: 'Open water', start: 95, end: 170, thumbnail: PICTURES.water, markers: [{ label: 'approved', tone: 'success' }], alt: 'The ferry at sea by moonlight.' },
  { id: 'arrival', label: 'Into Saltmarsh', start: 170, end: 214, thumbnail: PICTURES.arrival, markers: [{ label: 'new', tone: 'info' }], alt: 'The ferry nearing a harbour with lit windows.' },
] as const

const NOTES = [
  { id: 'mara', name: 'Mara Lindqvist', note: 'The horizon tilts by the lighthouse.', initials: 'ML', tag: <Tag tone="warning">open</Tag> },
  { id: 'tom', name: 'Tom Achebe', note: 'Lower the engine under the music.', initials: 'TA', tag: <Tag tone="success">done</Tag> },
  { id: 'iris', name: 'Iris Penrose', note: 'Hold on the harbour lights.', initials: 'IP', tag: <Tag tone="warning">open</Tag> },
] as const

const DETAILS = [
  { id: 'length', label: 'Length', value: '3:34' },
  { id: 'captions', label: 'Captions', value: 'English, Welsh' },
  { id: 'due', label: 'Due', value: 'Friday at noon' },
]

const NOTES_AND_DETAILS = [
  {
    id: 'notes',
    label: 'Notes',
    badge: NOTES.length,
    content: (
      <RowList label="Notes" testId="film.notes">
        {NOTES.map((n) => (
          <Row key={n.id} id={n.id} start={<Avatar initials={n.initials} />} title={n.name} meta={n.note} end={n.tag} />
        ))}
      </RowList>
    ),
  },
  { id: 'details', label: 'Details', content: <KeyValue layout="rows" items={DETAILS} /> },
] as const

function Film() {
  const [current, setCurrent] = useState<string>('quay')
  const chapter = CHAPTERS.find((c) => c.id === current) ?? CHAPTERS[0]
  return (
    <>
      <div className={styles.film}>
        <Figure src={chapter.thumbnail} alt={chapter.alt} fit="cover" testId="film.picture" />
        <div className={styles.wide}>
          <Tabs label="The film" tabs={NOTES_AND_DETAILS} testId="film.tabs" />
        </div>
      </div>
      <ChapterList label="Chapters" chapters={CHAPTERS} currentId={current} onSelect={setCurrent} testId="film.chapters" />
    </>
  )
}

const DISHES = [
  { value: 'soup', label: 'Soup' },
  { value: 'pie', label: 'Pie' },
  { value: 'toastie', label: 'Toastie' },
] as const

type Dish = (typeof DISHES)[number]['value']

const LEFT_OUT = [
  { id: 'nuts', label: 'Nuts' },
  { id: 'milk', label: 'Milk' },
]

function Cafe() {
  const [dish, setDish] = useState<Dish>('soup')
  const [leftOut, setLeftOut] = useState(LEFT_OUT)
  const [ordered, setOrdered] = useState<Dish | null>(null)
  return (
    <>
      <Notice tone={ordered ? 'success' : 'info'} showIcon announce={ordered !== null} title={ordered ? `Your ${ordered} is ordered` : 'The kitchen is open'}>
        {ordered ? 'It comes to your seat.' : 'Last orders are at 20:10.'}
      </Notice>
      <RadioGroup label="Dish" variant="segmented" options={DISHES} value={dish} onChange={setDish} testId="cafe.dish" />
      <div className={styles.wide}>
        <Slider label="Pepper" unit="%" defaultValue={40} step={10} testId="cafe.pepper" />
      </div>
      <div className={styles.wide}>
        <TagGroup label="Leave out" items={leftOut} onRemove={(ids) => setLeftOut((all) => all.filter((x) => !ids.includes(x.id)))} emptyText="Nothing." testId="cafe.leave-out" />
      </div>
      <div className={styles.wide}>
        <Disclosure title="Can I eat on deck?" variant="row" defaultExpanded headingLevel={4} testId="cafe.deck">
          Yes, on the top deck. Watch for gulls.
        </Disclosure>
      </div>
      <Button onPress={() => setOrdered(dish)} testId="cafe.order">
        Order {dish}
      </Button>
    </>
  )
}

function Screen({ title, names, className, children }: { readonly title: string; readonly names: readonly string[]; readonly className?: string | undefined; readonly children: ReactNode }) {
  return (
    <div className={className}>
      <div className={styles.screen}>
        <div className={styles.bar}>
          <h3 className={styles.name}>{title}</h3>
          <Tag>example</Tag>
        </div>
        {children}
      </div>
      <p className={styles.names}>
        Made with{' '}
        {names.map((name, i) => (
          <span key={name}>
            {i > 0 && (i === names.length - 1 ? ' and ' : ', ')}
            <a href={`/components/${name.toLowerCase()}/`}>{name}</a>
          </span>
        ))}
        .
      </p>
    </div>
  )
}

export function AtWork() {
  return (
    <div className={styles.screens} data-testid="site.work">
      <Screen title="A film of the crossing" names={['Figure', 'Tabs', 'RowList', 'Avatar', 'KeyValue', 'ChapterList']}>
        <Film />
      </Screen>
      <Theme theme="harbour" surface={false}>
        <Screen title="The café, in a theme of its own" names={['Notice', 'RadioGroup', 'Slider', 'TagGroup', 'Disclosure']} className={styles.cafe}>
          <Cafe />
        </Screen>
      </Theme>
    </div>
  )
}
