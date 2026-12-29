// The part of Standard Schema 1.1.0 that a Form reads (https://standardschema.dev/schema). The specification says its types
// may be copied into a project, so there is no dependency.
export interface SchemaIssue {
  readonly message: string
  /** Each part is a key, or an object that holds one. */
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined
}

export type SchemaResult<Output> = { readonly value: Output; readonly issues?: undefined } | { readonly issues: ReadonlyArray<SchemaIssue> }

/** Any schema that follows Standard Schema, version 1. */
export interface StandardSchema<Output> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (value: unknown) => SchemaResult<Output> | Promise<SchemaResult<Output>>
    readonly types?: { readonly input: unknown; readonly output: Output } | undefined
  }
}
