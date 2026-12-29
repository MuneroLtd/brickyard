'use client'
// How a field tells the Form around it which error it is showing, so Form's error summary lists exactly the errors the
// fields show (GOV.UK error summary). A field registers while its error is on screen and unregisters when it goes.
// The summary used to read the errors from the DOM one animation frame after a refused submit; React Aria commits a
// field's error over two renders (the second from an effect), so in a browser the frame could come first and the
// summary missed fields, or showed none at all.
import { createContext, useContext } from 'react'

export interface FieldErrorEntry {
  /** The id of the control the summary's link moves focus to (a group's id for a group). */
  readonly inputId: string
  /** The field's `name`, which a server's error is given under. */
  readonly name?: string | undefined
  /** The error in words, as the field shows it. */
  readonly message: string
  /** The element showing the error: the summary orders its links by where each sits in the page. */
  readonly node: HTMLElement
}

export interface FormErrorRegistry {
  /** Called when a field's error appears or changes; returns the call that removes it. */
  readonly register: (entry: FieldErrorEntry) => () => void
}

export const FormErrorContext = createContext<FormErrorRegistry | null>(null)

export function useFormErrorRegistry(): FormErrorRegistry | null {
  return useContext(FormErrorContext)
}

/**
 * The Form's submit attempts so far: it counts up on every submit, refused or passing, on server errors arriving and on
 * a reset. A field shows what its validation said at the latest attempt (errors on submit); null outside a
 * Brickyard Form, where a field shows React Aria's validation as it commits it.
 */
export const FormAttemptContext = createContext<number | null>(null)

export function useFormAttempt(): number | null {
  return useContext(FormAttemptContext)
}

/** The entries in the order their errors sit in the page, which is the order of the fields. */
export function inPageOrder(entries: Iterable<FieldErrorEntry>): FieldErrorEntry[] {
  return [...entries].sort((a, b) => {
    if (a.node === b.node) return 0
    return a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  })
}
