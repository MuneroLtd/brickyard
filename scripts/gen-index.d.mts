// Types for src/index.test.tsx, which runs the generator inside Vitest.
import type { Measured } from '../src/component-index/index.ts'

/** Where index.json's JSON Schema is served (its $schema): beside components/index.json in the catalogue's build. */
export const INDEX_SCHEMA_URL: string

/** The files the index writes: [absolute path, text] — index.json first, then index.schema.json, then each component's README. */
export function indexOutputs(input: { readonly measured: Record<string, Measured> }): Array<[string, string]>

/** A file's text as it is on disk now, or undefined when there is none. */
export function currentText(file: string): string | undefined

/** Writes the outputs (update) or lists the stale ones, relative to the package root. */
export function applyOutputs(outputs: Array<[string, string]>, options: { readonly update: boolean }): string[]
