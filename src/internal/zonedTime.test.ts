// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { instantInWords, plainZone, zoneInWords } from './zonedTime'

describe('instants and zones in words', () => {
  it.each([
    ['09:00 GMT+0', '09:00 GMT'],
    ['09:00 GMT', '09:00 GMT'],
    ['09:00 GMT+01:00', '09:00 GMT+01:00'],
    ['09:00 GMT+0:30', '09:00 GMT+0:30'],
    ['09:00 GMT-5', '09:00 GMT-5'],
    ['غرينتش+0', 'غرينتش'],
    ['غرينتش+3', 'غرينتش+3'],
  ])('%s is written %s', (text, plain) => {
    expect(plainZone(text)).toBe(plain)
  })

  it.each(['en-GB', 'en-US', 'de', 'fr', 'ar', 'ja'])('%s: a winter time in London has no +0', (locale) => {
    expect(instantInWords(new Date('2026-01-02T09:00:00Z'), 'Europe/London', locale)).not.toContain('+0')
  })

  it('a zone with a city is written with it, another as it is', () => {
    expect(zoneInWords('America/New_York')).toBe('New York time (America/New_York)')
    expect(zoneInWords('UTC')).toBe('UTC')
  })
})
