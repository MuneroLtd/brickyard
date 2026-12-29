// The same page as ../root, from the components' own entries: check-next.mjs compares what the two send.
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Button } from '@munero/brickyard/Button'
import { THEMES } from '@munero/brickyard/Theme'

export default function Page() {
  return (
    <BrickyardProvider>
      <Button testId="weight.button">{THEMES.length} themes</Button>
    </BrickyardProvider>
  )
}
