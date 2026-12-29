'use client'
// What a WidgetGrid tells the Widget rendered in one of its cells: its test id, whether the page is being edited, and
// the edit controls to show in the widget's header while it is.
import { createContext, type ReactNode, useContext } from 'react'

export interface WidgetFrame {
  /** The cell's test id, `<page>.widget.<instance-id>`. */
  readonly testId?: string
  readonly isEditing: boolean
  /** Move, arrange and remove controls (edit mode only). */
  readonly editControls?: ReactNode
}

export const WidgetFrameContext = createContext<WidgetFrame | null>(null)

export function useWidgetFrame(): WidgetFrame | null {
  return useContext(WidgetFrameContext)
}
