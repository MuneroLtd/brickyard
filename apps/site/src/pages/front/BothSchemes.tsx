// What AAA covers, shown twice: the theme's light half and its dark one, each named. In each, four pairs of colours the
// components draw, with the contrast measured from the theme's own values when the site is built, and a few controls.
import { useState } from 'react'
import { Button } from '@munero/brickyard/Button'
import { Cluster } from '@munero/brickyard/Cluster'
import { Dialog, DialogActions, DialogBody, DialogTrigger } from '@munero/brickyard/Dialog'
import { Notice } from '@munero/brickyard/Notice'
import { NumberField } from '@munero/brickyard/NumberField'
import { Stack } from '@munero/brickyard/Stack'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { Tag } from '@munero/brickyard/Tag'
import { TextField } from '@munero/brickyard/TextField'
import { Theme } from '@munero/brickyard/Theme'
import { ToggleGroup } from '@munero/brickyard/ToggleGroup'
import { tid } from '@munero/brickyard/testing'
import contrast from 'virtual:brickyard/theme-contrast'
import { usePrefs } from '../../prefs'
import styles from './BothSchemes.module.css'

const TRIPS = [
  { id: 'single', label: 'Single' },
  { id: 'return', label: 'Return' },
] as const

type Trip = (typeof TRIPS)[number]['id']

const PAIRS = [
  { id: 'ink', label: 'Text' },
  { id: 'on-action', label: 'Main button' },
  { id: 'success', label: 'Success' },
  { id: 'danger', label: 'Error' },
] as const

/** One booking shared by both, so a change in one is seen in the other. */
function useBooking() {
  const [trip, setTrip] = useState<Trip>('return')
  const [people, setPeople] = useState(2)
  return { trip, setTrip, people, setPeople }
}

function Book({ isDisabled, testId }: { readonly isDisabled: boolean; readonly testId: string }) {
  const [bookings, setBookings] = useState(0)
  return (
    <Cluster gap="4" align="center">
      <DialogTrigger>
        <Button isDisabled={isDisabled} testId={tid(testId, 'book')}>
          Book crossing
        </Button>
        <Dialog title="Book crossing" testId={tid(testId, 'dialog')}>
          {({ close }) => (
            <>
              <DialogBody>
                <Stack gap="4">
                  <p>This is part of the example: nothing is sent.</p>
                  <TextField label="Name on the ticket" defaultValue="Ana Reyes" testId={tid(testId, 'name')} />
                </Stack>
              </DialogBody>
              <DialogActions>
                <Button onPress={close}>Cancel</Button>
                <Button
                  variant="primary"
                  onPress={() => {
                    setBookings((n) => n + 1)
                    close()
                  }}
                >
                  Confirm booking
                </Button>
              </DialogActions>
            </>
          )}
        </Dialog>
      </DialogTrigger>
      <StatusLine message={bookings > 0 ? 'Crossing booked.' : null} messageKey={bookings} testId={tid(testId, 'status')} />
    </Cluster>
  )
}

function Half({ scheme, name, booking }: { readonly scheme: 'light' | 'dark'; readonly name: string; readonly booking: ReturnType<typeof useBooking> }) {
  const { look } = usePrefs()
  const ratios = contrast[look.brand]?.[scheme]
  const testId = `booking.${scheme}`
  // An emptied number field has no number.
  const isEmpty = Number.isNaN(booking.people)
  return (
    <Theme colorScheme={scheme}>
      <section className={styles.panel} aria-labelledby={`${scheme}-theme`} data-testid={testId}>
        <Cluster gap="3" align="center">
          <h3 id={`${scheme}-theme`} className={styles.name}>
            {name}
          </h3>
          <Tag>example</Tag>
        </Cluster>
        <dl className={styles.pairs} data-testid={tid(testId, 'contrast')}>
          {PAIRS.map((pair) => (
            <div key={pair.id} className={styles.pair} data-pair={pair.id}>
              <dt>{pair.label}</dt>
              <dd>{ratios?.[pair.id]}:1</dd>
            </div>
          ))}
        </dl>
        <div className={styles.fields}>
          <ToggleGroup label="Ticket" items={TRIPS} value={booking.trip} onChange={booking.setTrip} testId={tid(testId, 'trip')} />
          <div className={styles.wide}>
            <NumberField label="Passengers" minValue={1} maxValue={9} value={booking.people} onChange={booking.setPeople} isInvalid={isEmpty} errorMessage="Enter 1 to 9." testId={tid(testId, 'people')} />
          </div>
          <Book isDisabled={isEmpty} testId={testId} />
        </div>
        <div className={styles.wide}>
          <Notice tone="warning" showIcon title="The 19:50 to Saltmarsh is 10 minutes late">
            It leaves from berth 3 tonight.
          </Notice>
        </div>
      </section>
    </Theme>
  )
}

export function BothSchemes() {
  const booking = useBooking()
  return (
    <div className={styles.halves} data-testid="site.schemes">
      <Half scheme="light" name="Light theme" booking={booking} />
      <Half scheme="dark" name="Dark theme" booking={booking} />
    </div>
  )
}
