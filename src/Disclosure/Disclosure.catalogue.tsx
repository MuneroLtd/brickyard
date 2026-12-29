// Disclosure in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Tag } from '../Tag/Tag'
import { Disclosure, DisclosureGroup } from './Disclosure'

export const states: CatalogueEntry['states'] = [
  {
    name: 'section, closed, with a summary',
    render: ({ testId }) => (
      <Disclosure title="Video" summary="MP4 · H.264 · 1920 × 1080" testId={testId}>
        <p>Frame rate 25 fps, two-pass encoding.</p>
      </Disclosure>
    ),
  },
  {
    name: 'section, open',
    render: ({ testId }) => (
      <Disclosure title="Advanced" defaultExpanded headingLevel={2} testId={testId}>
        <p>Keyframe every 2 seconds; colour range limited.</p>
      </Disclosure>
    ),
  },
  {
    name: 'row, with Tags and a line as its summary',
    render: ({ testId }) => (
      <Disclosure
        title="Main website"
        variant="row"
        summary={
          <>
            <Tag tone="success">On</Tag> Sent 14 Dec 2026
          </>
        }
        testId={testId}
      >
        <p>Published to the site's video page within 10 minutes.</p>
      </Disclosure>
    ),
  },
  {
    name: 'inline: an answer in the text flow',
    render: ({ testId }) => (
      <Disclosure title="Why these?" variant="inline" testId={testId}>
        <p>They match words in the title and the first minute of the transcript.</p>
      </Disclosure>
    ),
  },
  {
    name: 'disabled: its reason after "Not available:"',
    render: ({ testId }) => (
      <Disclosure title="Audio" summary="AAC · normalised to −16 LUFS" reason="this preset exports video without sound" testId={testId}>
        <p>Sample rate 48 kHz.</p>
      </Disclosure>
    ),
  },
  {
    name: 'foldBelow medium (closed under 600 px of its own width)',
    render: ({ testId }) => (
      <Disclosure title="Captions" foldBelow="medium" summary="English, burned in" testId={testId}>
        <p>Captions follow the transcript, 42 characters a line.</p>
      </Disclosure>
    ),
  },
  {
    name: 'group, several open (the default)',
    render: ({ testId }) => (
      <DisclosureGroup defaultExpandedKeys={['site', 'feed']} testId={testId}>
        <Disclosure id="site" title="Main website" variant="row">
          <p>The site's video page.</p>
        </Disclosure>
        <Disclosure id="feed" title="Partner feed" variant="row">
          <p>An RSS feed partners read every hour.</p>
        </Disclosure>
      </DisclosureGroup>
    ),
  },
  {
    name: 'group, one open (allowsMultipleExpanded false)',
    render: ({ testId }) => (
      <DisclosureGroup allowsMultipleExpanded={false} defaultExpandedKeys={['video']} testId={testId}>
        <Disclosure id="video" title="Video">
          <p>MP4, H.264.</p>
        </Disclosure>
        <Disclosure id="audio" title="Audio">
          <p>AAC.</p>
        </Disclosure>
      </DisclosureGroup>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <DisclosureGroup
      defaultExpandedKeys={['video']}
    >
      <Disclosure
        id="video"
        title="Video"
        summary="MP4 · H.264 · 1920 × 1080"
        testId={testId}
      >
        <p>25 frames a second.</p>
      </Disclosure>
      <Disclosure
        title="Advanced"
        summary="2 settings"
        testId="export.advanced"
      >
        <p>Keyframe every 2 seconds.</p>
      </Disclosure>
      <Disclosure
        title="Audio"
        reason="this preset has no sound"
        testId="export.audio"
      >
        <p>Two channels, 192 kbit/s.</p>
      </Disclosure>
    </DisclosureGroup>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <Disclosure title="Video" defaultExpanded>
      <p>25 frames a second.</p>
    </Disclosure>
  ),
}
