import { useState } from 'react'
import { Avatar } from '../../components/Avatar'
import { Button, type ButtonVariant } from '../../components/Button'
import { Card } from '../../components/Card'
import { ProgressRing } from '../../components/ProgressRing'
import { SheetShell } from '../../components/SheetShell'
import { StatLockup } from '../../components/StatLockup'
import { Stepper } from '../../components/Stepper'
import { TextField } from '../../components/TextField'
import { Caption, Note, Section } from './Section'

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'danger']

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export function ButtonsSection() {
  return (
    <Section id="buttons" title="Buttons">
      <Note>
        Real screens have one chalk-filled primary per view. This grid shows every variant, size and state
        side by side. Tab through for the focus ring.
      </Note>
      {VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-col gap-3">
          <Caption>{variant}</Caption>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant={variant} size="l">
              Large
            </Button>
            <Button variant={variant} size="m">
              Medium
            </Button>
            <Button variant={variant} size="s">
              Small
            </Button>
            <Button variant={variant} size="icon" aria-label="Add" icon={<PlusIcon />} />
            <Button variant={variant} size="icon-l" aria-label="Add (large)" icon={<PlusIcon />} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant={variant} disabled>
              Disabled
            </Button>
            <Button variant={variant} loading>
              Loading
            </Button>
            <Button variant={variant} icon={<PlusIcon />}>
              With icon
            </Button>
          </div>
        </div>
      ))}
    </Section>
  )
}

export function CardsSection() {
  const [taps, setTaps] = useState(0)
  return (
    <Section id="cards" title="Cards">
      <Card title="Static card" label="Info">
        <p className="type-body-m text-text-mid">Elevation through lightness, no shadow.</p>
      </Card>
      <Card pressable onClick={() => setTaps((n) => n + 1)} title="Pressable card" label={`Taps ${taps}`}>
        <span className="type-body-m block text-text-mid">A real button: scales to 0.98, one surface step up.</span>
      </Card>
      <Card title="Nested">
        <Card nested compact title="Inner card">
          <p className="type-body-m text-text-mid">Each level steps up one surface.</p>
        </Card>
      </Card>
    </Section>
  )
}

export function SheetSection() {
  const [open, setOpen] = useState(false)
  return (
    <Section id="sheet" title="Sheet">
      <div>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Open sheet
        </Button>
      </div>
      <Note>Close with the button, Esc or a tap on the scrim. Focus returns here.</Note>
      <SheetShell open={open} onClose={() => setOpen(false)} title="Sample sheet">
        <div className="flex flex-col gap-3 pb-4">
          {Array.from({ length: 12 }, (_, index) => (
            <Card key={index} nested compact title={`Row ${index + 1}`}>
              <p className="type-body-m text-text-mid">Scrollable content, overscroll stays inside.</p>
            </Card>
          ))}
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </SheetShell>
    </Section>
  )
}

export function StepperSection() {
  const [weight, setWeight] = useState(82.5)
  const [reps, setReps] = useState(8)
  return (
    <Section id="stepper" title="Stepper">
      <Card>
        <Stepper
          label="Weight"
          unit="KG"
          unitName="kilograms"
          value={weight}
          step={2.5}
          max={999.5}
          onChange={setWeight}
        />
      </Card>
      <Card>
        <Stepper label="Reps" unit="REPS" unitName="reps" value={reps} step={1} max={999} onChange={setReps} />
      </Card>
      <Card>
        <Stepper label="Weight (disabled)" unit="KG" unitName="kilograms" value={60} step={2.5} max={999.5} onChange={() => {}} disabled />
      </Card>
      <div className="flex gap-3">
        <Button size="s" variant="secondary" onClick={() => setWeight(0)}>
          Weight min
        </Button>
        <Button size="s" variant="secondary" onClick={() => setWeight(999.5)}>
          Weight max
        </Button>
      </div>
      <Note>Focus a value, then use arrows, PageUp/PageDown, Home and End.</Note>
    </Section>
  )
}

export function RingSection() {
  const [value, setValue] = useState(0.66)
  return (
    <Section id="ring" title="Progress ring">
      <div className="flex flex-wrap items-center gap-6">
        <ProgressRing size="s" value={value} valueText={`${Math.round(value * 100)} percent`} />
        <ProgressRing size="m" value={value} tone={value >= 1 ? 'accent' : 'primary'} valueText={`${Math.round(value * 100)} percent`} />
      </div>
      <ProgressRing size="l" value={value} tone={value >= 1 ? 'accent' : 'primary'} valueText={`${Math.round(value * 100)} percent`} />
      <div className="flex flex-wrap gap-3">
        {[0, 0.33, 0.66, 1, 1.2].map((v) => (
          <Button key={v} size="s" variant="secondary" onClick={() => setValue(v)}>
            {Math.round(v * 100)}%
          </Button>
        ))}
      </div>
      <Note>Gold only from 100% (goal reached). At 0 no dot, at 120% a full ring with the label 120%.</Note>
    </Section>
  )
}

const NAMES = ['anna', 'ben', 'carla', 'dmitri', 'eva', 'felix', 'gina', 'hugo']

export function AvatarsSection() {
  return (
    <Section id="avatars" title="Avatars">
      <div className="flex items-end gap-4">
        {(['xs', 's', 'm', 'l', 'xl'] as const).map((size) => (
          <Avatar key={size} username="anna" size={size} />
        ))}
      </div>
      <div className="flex flex-wrap gap-4">
        {NAMES.map((name) => (
          <Avatar key={name} username={name} size="l" alt={name} />
        ))}
      </div>
      <Caption>Me ring (chalk) and empty-username fallback</Caption>
      <div className="flex items-center gap-5 p-1">
        <Avatar username="anna" size="l" ring />
        <Avatar size="l" />
      </div>
    </Section>
  )
}

export function LockupSection() {
  return (
    <Section id="lockup" title="Stat lockup">
      <StatLockup number="65" label="KG" value="Bench" />
    </Section>
  )
}

export function TextFieldSection() {
  const [visible, setVisible] = useState(false)
  return (
    <Section id="fields" title="Text fields">
      <Note>17px text keeps iOS from zooming. The focus ring always shows in text fields. Errors replace the hint.</Note>
      <div className="flex flex-col gap-4">
        <TextField label="Name" placeholder="Max" />
        <TextField label="Name" hint="Shown to your crew." defaultValue="Max" />
        <TextField label="Username" prefix="@" defaultValue="max" hint="You can't change it later." />
        <TextField label="Username" prefix="@" defaultValue="max" error="That username is taken. Try another one." />
        <TextField
          label="Password"
          type={visible ? 'text' : 'password'}
          defaultValue="secret-secret"
          trailing={
            <Button
              variant="ghost"
              size="icon"
              aria-label={visible ? 'Hide password' : 'Show password'}
              aria-pressed={visible}
              onClick={() => setVisible((v) => !v)}
              icon={<span aria-hidden="true">{visible ? '–' : '•'}</span>}
            />
          }
        />
        <TextField label="Disabled" disabled defaultValue="Locked" />
      </div>
    </Section>
  )
}
