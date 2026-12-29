// The address of the catalogue's single-state view (StatePage.tsx): one catalogue state of one component, alone on the
// page. The site's component pages frame a state there when it cannot sit inside the page (an open overlay, a page's
// own landmarks, a state that takes focus as it appears). The catalogue is served at /catalogue/.

/** `slug` is the component's lower-case name, `n` the state's place in its <Name>.catalogue.tsx. */
export const stateFrameSrc = (slug: string, n: number) => `/catalogue/?state=${encodeURIComponent(slug)}&n=${n}`
