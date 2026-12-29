import { useState } from 'react'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Button } from '@munero/brickyard/Button'
import { StatusLine } from '@munero/brickyard/StatusLine'

export function App() {
  const [saved, setSaved] = useState(false)
  const testMode = new URLSearchParams(location.search).has('test')
  return (
    <BrickyardProvider testMode={testMode}>
      <Button testId="review.save" onPress={() => setSaved(true)}>
        Save
      </Button>
      <StatusLine message={saved ? 'Saved.' : null} testId="review.status" />
    </BrickyardProvider>
  )
}
