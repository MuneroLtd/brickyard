// Holds every animation that starts from now on, so React Aria keeps a closing overlay mounted in its exit state the
// way a browser does while the exit animation runs. jsdom has no animations: without this an overlay unmounts the
// moment it closes, and a test about what a leaving overlay may still do passes without the code it is about.
export function holdExitAnimations(): () => void {
  const had = Object.prototype.hasOwnProperty.call(Element.prototype, 'getAnimations')
  const before = (Element.prototype as { getAnimations?: unknown }).getAnimations
  const running = { playState: 'running', finished: new Promise<never>(() => undefined) } as unknown as Animation
  Object.defineProperty(Element.prototype, 'getAnimations', { configurable: true, writable: true, value: () => [running] })
  return () => {
    if (had) Object.defineProperty(Element.prototype, 'getAnimations', { configurable: true, writable: true, value: before })
    else delete (Element.prototype as { getAnimations?: unknown }).getAnimations
  }
}
