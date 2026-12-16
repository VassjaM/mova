import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { HoldToLogButton, type HoldToLogHandle } from '../../components/HoldToLogButton'
import { duration } from '../../lib/motion'
import { Caption, Note, Section } from './Section'

const AUTO_RESET_MS = 1200

export function HoldSection() {
  const [mode, setMode] = useState<'hold' | 'tap'>('hold')
  const [events, setEvents] = useState<string[]>([])
  const handle = useRef<HoldToLogHandle>(null)
  const resetTimer = useRef<number>(0)

  const log = (text: string) => setEvents((list) => [`${new Date().toLocaleTimeString()} ${text}`, ...list].slice(0, 8))

  useEffect(() => () => window.clearTimeout(resetTimer.current), [])

  return (
    <Section id="hold" title="Hold to log">
      <div className="flex justify-center rounded-l bg-surface-1 py-8">
        <HoldToLogButton
          ref={handle}
          mode={mode}
          label="Log set"
          onComplete={() => {
            log('completed')
            // Auto-reset so the demo can be repeated
            window.clearTimeout(resetTimer.current)
            resetTimer.current = window.setTimeout(() => handle.current?.reset(), AUTO_RESET_MS)
          }}
          onCancel={(percent) => log(`cancelled at ${percent}%`)}
          onTapHint={() => log('tap hint')}
        />
      </div>
      <div className="flex items-center gap-3">
        <Button variant="secondary" size="s" onClick={() => setMode((m) => (m === 'hold' ? 'tap' : 'hold'))}>
          Mode: {mode}
        </Button>
        <Note>Hold {duration.hold * 1000}ms to log. Keyboard: Tab, then Enter.</Note>
      </div>
      <Caption>Event log</Caption>
      <ul className="tabular type-body-s min-h-24 rounded-l bg-surface-1 p-4 text-text-mid" aria-live="off">
        {events.length === 0 ? <li>No events yet</li> : events.map((line, i) => <li key={`${i}-${line}`}>{line}</li>)}
      </ul>
    </Section>
  )
}
