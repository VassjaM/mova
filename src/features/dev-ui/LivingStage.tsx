import { useState, useSyncExternalStore } from 'react'
import { LivingBlob } from '../../components/LivingBlob'
import { Button } from '../../components/Button'
import { Switch } from '../../components/Switch'
import { sequence } from '../../lib/motion'
import { setPref, usePrefs } from '../../lib/prefs'
import { getMaxRunning, runningCount, setMaxRunning, subscribeRunning } from '../blob/blobRegistry'
import type { Mood } from '../blob/mood'
import { Caption, Note } from './Section'

const MOODS: Mood[] = ['idle', 'happy', 'sleepy', 'wink', 'wow']
const COUNTS = [8, 16, 24]
const CAPS = [8, 12, 16, 24]
const NAMES = ['anna', 'ben', 'carla', 'dmitri', 'eva', 'felix', 'gina', 'hugo', 'ida', 'jonas', 'kira', 'leo', 'mia', 'nico', 'olga', 'paul', 'quinn', 'rosa', 'sven', 'tara', 'uwe', 'vera', 'wim', 'yara']

/**
 * Spec 16 build step 3: the living blob with its tap reactions, and the stress grid for the iPhone
 * measurement (Safari Timeline, 10 s idle) that sets `maxRunning`.
 */
export function LivingStage() {
  const prefs = usePrefs()
  const [mood, setMood] = useState<Mood>('idle')
  const [count, setCount] = useState(16)
  const [cap, setCap] = useState<number>(getMaxRunning())
  const running = useSyncExternalStore(subscribeRunning, runningCount, runningCount)

  return (
    <div className="flex flex-col gap-4">
      <Caption>Living blob and tap reactions (spec 16 BL3-BL6)</Caption>
      <Note>
        Tap: hop and happy, then wink, then happy. Three fast taps: a wiggle. Start a swipe on it: nothing happens. Pressing a sleepy
        blob wakes it for this session. Reduced motion or the switch below: faces change, nothing moves.
      </Note>
      <div className="flex flex-wrap gap-2">
        {MOODS.map((m) => (
          <Button key={m} size="s" variant={m === mood ? 'primary' : 'secondary'} aria-pressed={m === mood} onClick={() => setMood(m)}>
            {m}
          </Button>
        ))}
      </div>
      <div className="flex items-end gap-6 rounded-l bg-surface-1 p-4">
        <LivingBlob username="anna" size="xl" mood={mood} label="Demo blob, big" own />
        <LivingBlob username="ben" size="hero" mood={mood} label="Demo blob, hero" />
        <LivingBlob username="carla" size="l" mood={mood} label="Demo blob, large" />
      </div>
      <Switch label="Animated blobs" checked={prefs.livingBlobs} onChange={(v) => setPref('livingBlobs', v)} />

      <Caption>Stress grid: {count} living blobs (spec 16 section 7)</Caption>
      <Note>
        For the iPhone measurement: Safari Timeline, 10 s idle, average CPU and long tasks. Raise the cap above the number of blobs to
        run all of them; lower it to see the rest hold a still pose. Shipped cap: {sequence.blob.maxRunning}.
      </Note>
      <p role="status" className="type-title-s tabular text-text-hi">
        Running {running} of {count} (cap {cap})
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="type-label-s text-text-low">Blobs</span>
        {COUNTS.map((c) => (
          <Button key={c} size="s" variant={c === count ? 'primary' : 'secondary'} aria-pressed={c === count} onClick={() => setCount(c)}>
            {c}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="type-label-s text-text-low">Cap</span>
        {CAPS.map((c) => (
          <Button
            key={c}
            size="s"
            variant={c === cap ? 'primary' : 'secondary'}
            aria-pressed={c === cap}
            onClick={() => {
              setCap(c)
              setMaxRunning(c)
            }}
          >
            {c}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-3 rounded-l bg-surface-1 p-4">
        {NAMES.slice(0, count).map((name) => (
          <LivingBlob key={name} username={name} size="m" />
        ))}
      </div>
    </div>
  )
}
