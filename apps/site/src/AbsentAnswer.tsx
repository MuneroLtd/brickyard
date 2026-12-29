// What to use in place of something Brickyard does not have (absent.ts), or how components are added when nothing does its job.
import { Fragment } from 'react'
import { Link } from '@munero/brickyard/Link'
import type { Absent } from './absent'

export function AbsentAnswer({ absent }: { readonly absent: Absent }) {
  if (absent.instead.length === 0) {
    return (
      <>
        A component is added when an app needs it. <Link href="/docs/contributing/">How to ask for one</Link>
      </>
    )
  }
  return absent.instead.map(({ name, does }) => (
    <Fragment key={name}>
      <Link href={`/components/${name.toLowerCase()}/`}>{name}</Link> {does}{' '}
    </Fragment>
  ))
}
