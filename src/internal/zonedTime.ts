// Instants and time zones in words, for the fields that hold a time (DateTimeField, ScheduleField).

/** Greenwich Mean Time is written "GMT+0" by some browsers, and in some languages with their own word for GMT. */
export function plainZone(text: string): string {
  return text.replace(/(\p{L})[\u200e\u200f]?\+0(?![:\d])/u, '$1')
}

/** A time zone written out: "London time (Europe/London)", or its id alone when it names no city ("UTC"). */
export function zoneInWords(timeZone: string): string {
  const parts = timeZone.split('/')
  if (parts.length < 2 || parts[0] === 'Etc') return timeZone
  return `${(parts.at(-1) ?? '').replace(/_/g, ' ')} time (${timeZone})`
}

/** An instant as people write it, on the 24-hour clock and with its zone: "26 December 2026 at 09:00 GMT". */
export function instantInWords(instant: Date, timeZone: string, locale: string): string {
  return plainZone(
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
      timeZoneName: 'short',
    }).format(instant),
  )
}

/** A day as people write it: "26 December 2026". `day` is midnight UTC of that day. */
export function dayInWords(day: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(day)
}
