// The measured contrast apps/site/theme-contrast.ts serves at build time.
declare module 'virtual:brickyard/theme-contrast' {
  type Ratios = Readonly<Record<'ink' | 'on-action' | 'success' | 'danger', string>>
  /** By theme and scheme: each foreground's contrast on the ground it is shown on, "16.9" for 16.9:1. */
  const contrast: Readonly<Record<import('@munero/brickyard/Theme').ThemeId, { readonly light: Ratios; readonly dark: Ratios }>>
  export default contrast
}
