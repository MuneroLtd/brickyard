'use client'
// Avatar: a small mark of a thing's initials, or its picture, set before the name it stands for. Always decorative
// (aria-hidden, the image alt=""): the name beside it carries the meaning, so the mark adds nothing for assistive tech
// and takes no label (W3C decorative images, H67). The caller gives the initials, because names do not split
// reliably into parts; at most two graphemes are shown, counted with Intl.Segmenter so an accented letter or an emoji
// sequence is one. The picture shows only once it has loaded; the initials show while it loads and when it fails,
// including a failure before hydration, which fires no onError and is read from the image once after mount.
import { useEffect, useRef, useState } from 'react'
import { dataStateFrom, tid, type TestIdProps } from '../utils'
import styles from './Avatar.module.css'

export interface AvatarProps extends TestIdProps {
  /** The initials, as the app gives them ("TW"). At most the first two graphemes are shown. */
  readonly initials: string
  /** A picture to show instead of the initials once it has loaded; the initials stay if it fails. Every viewer's browser requests it, so pass a URL your app chose or checked. */
  readonly src?: string
}

let segmenter: Intl.Segmenter | undefined

/** How much of `initials` is read: room for two long emoji sequences, and a bound on a value the app did not check. */
const READ_AT_MOST = 64

/** The first two graphemes of `initials`, trimmed: a letter with combining marks or an emoji sequence counts as one. */
function clampInitials(initials: string): string {
  segmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return Array.from(segmenter.segment(initials.trimStart().slice(0, READ_AT_MOST).trimEnd()), (s) => s.segment)
    .slice(0, 2)
    .join('')
}

type Settled = { readonly src: string; readonly outcome: 'loaded' | 'failed' }

export function Avatar({ initials, src, testId }: AvatarProps) {
  const picture = src !== undefined && src !== '' ? src : undefined
  // The outcome is kept with the src it belongs to, so a new src reads as loading until it settles.
  const [settled, setSettled] = useState<Settled | null>(null)
  const image = useRef<HTMLImageElement>(null)
  const outcome = picture !== undefined && settled?.src === picture ? settled.outcome : undefined

  useEffect(() => {
    // An image that settled before React attached its handlers (server-rendered, or cached) fires no event: read it.
    const el = image.current
    if (picture === undefined || el === null || !el.complete) return
    setSettled({ src: picture, outcome: el.naturalWidth === 0 ? 'failed' : 'loaded' })
  }, [picture])

  const state = dataStateFrom({ isLoading: picture !== undefined && outcome === undefined, isInvalid: outcome === 'failed' })
  return (
    <span className={styles.avatar} aria-hidden="true" data-testid={tid(testId)} data-state={state}>
      <span className={styles.initials} data-testid={tid(testId, 'initials')}>
        {clampInitials(initials)}
      </span>
      {picture !== undefined ? (
        <img
          ref={image}
          className={styles.image}
          referrerPolicy="no-referrer"
          src={picture}
          alt=""
          decoding="async"
          data-testid={tid(testId, 'image')}
          onLoad={() => setSettled({ src: picture, outcome: 'loaded' })}
          onError={() => setSettled({ src: picture, outcome: 'failed' })}
        />
      ) : null}
    </span>
  )
}
