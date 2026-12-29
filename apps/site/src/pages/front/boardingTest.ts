// The Playwright check the front page prints. tests/visual/site.spec.ts and Landing.test.tsx make the same check, so what
// is printed is what passes. No line is longer than 33 characters, so that a 320 px phone shows them whole.
export const BOARDING_TEST = `await expect(
  page.getByTestId('ferry.ramp')
).toHaveAttribute(
  'data-state', 'success'
)`
