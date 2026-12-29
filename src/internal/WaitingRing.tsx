// The ring a waiting button turns: three quarters of a circle, drawn as a stroke in the text colour. An SVG and not a
// gradient or a transparent border, because forced colours drops the one and fills in the other.
export function WaitingRing({ className }: { readonly className: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="2" pathLength="4" strokeDasharray="3 1" />
    </svg>
  )
}
