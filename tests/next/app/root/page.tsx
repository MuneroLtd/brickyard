// The same page as ../entry, from the root entry: check-next.mjs compares what the two send.
import { BrickyardProvider, Button, THEMES } from '@munero/brickyard'

export default function Page() {
  return (
    <BrickyardProvider>
      <Button testId="weight.button">{THEMES.length} themes</Button>
    </BrickyardProvider>
  )
}
