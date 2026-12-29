// The Theme panel's contents (SiteActions.tsx): the colour scheme. Loaded the first time the panel opens, so a page's
// script does not carry RadioGroup for a panel most visitors never open.
import type { ColorScheme } from '@munero/brickyard/BrickyardProvider'
import { PopoverSection } from '@munero/brickyard/Popover'
import { RadioGroup } from '@munero/brickyard/RadioGroup'
import { usePrefs } from './prefs'

const SCHEMES: readonly { readonly value: ColorScheme; readonly label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export default function ThemeChoices() {
  const { look, setLook } = usePrefs()
  return (
    <PopoverSection>
      <RadioGroup<ColorScheme>
        label="Colour scheme"
        variant="segmented"
        options={SCHEMES}
        value={look.scheme}
        onChange={(scheme) => setLook({ ...look, scheme })}
        testId="site.theme-panel.scheme"
      />
    </PopoverSection>
  )
}
