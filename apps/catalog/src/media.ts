// Demo pictures for the catalogue and its showcase pages, drawn as SVG data URLs so the catalogue needs no image files.
// Brand-neutral: a made-up mark ("Northwind"), a landscape, a chart. Not meant to look like any real brand.
const url = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/** A wordmark drawn for a dark ground (light letters). */
export const LOGO_FOR_DARK = url(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120"><circle cx="60" cy="60" r="34" fill="#f4aa3d"/><path d="M44 74l16-30 16 30z" fill="#0a0f14"/><text x="108" y="74" font-family="Arial, sans-serif" font-weight="700" font-size="38" fill="#f3f5f7">Northwind</text></svg>`,
)
/** The same mark for a light ground (dark letters). */
export const LOGO_FOR_LIGHT = url(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120"><circle cx="60" cy="60" r="34" fill="#733e00"/><path d="M44 74l16-30 16 30z" fill="#ffffff"/><text x="108" y="74" font-family="Arial, sans-serif" font-weight="700" font-size="38" fill="#121c26">Northwind</text></svg>`,
)
/** A square avatar version of the mark, transparent. */
export const MARK = url(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#01545c"/><path d="M36 80l24-44 24 44z" fill="#f3f5f7"/></svg>`,
)
/** A landscape, as a stand-in for a photo or a video frame. */
export const LANDSCAPE = url(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#d4ecee"/><circle cx="500" cy="90" r="42" fill="#f4aa3d"/><path d="M0 260l140-110 120 90 110-70 270 170H0z" fill="#01545c"/><path d="M0 300l200-60 180 50 260-40v110H0z" fill="#0a3a40"/></svg>`,
)
/** The landscape as a pencil sketch: grey outlines on paper, the "before" of a design-against-result pair. */
export const SKETCH = url(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#f7f7f4"/><g fill="none" stroke="#5c6670" stroke-width="3" stroke-linejoin="round"><circle cx="500" cy="90" r="42"/><path d="M0 260l140-110 120 90 110-70 270 170"/><path d="M0 300l200-60 180 50 260-40"/></g></svg>`,
)
/** A wide banner. */
export const BANNER = url(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 400"><rect width="1280" height="400" fill="#121c26"/><circle cx="220" cy="200" r="90" fill="#f4aa3d"/><path d="M180 240l40-80 40 80z" fill="#121c26"/><text x="360" y="230" font-family="Arial, sans-serif" font-weight="700" font-size="72" fill="#f3f5f7">Northwind Field Notes</text></svg>`,
)
/** A square picture for an Avatar: water, a hill and a sun. */
export const AVATAR_PICTURE = url(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#1f4e6b"/><path d="M0 44c10-6 22-6 32 0s22 6 32 0v20H0z" fill="#7fb7d6"/><circle cx="44" cy="20" r="9" fill="#f2c14e"/></svg>`,
)
/** A picture that never loads, for an Avatar whose initials stay. */
export const AVATAR_BROKEN = 'data:image/png;base64,broken'
