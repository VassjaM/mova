import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { buildScene, type Scene, type SceneKind } from '../../animations/blobMotion'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Button } from '../../components/Button'
import { announce } from '../../lib/announce'
import { gsap, useGSAP } from '../../lib/gsap'
import { usePrefs } from '../../lib/prefs'
import type { CrewPlay, PlayBlob } from '../blob/crewPlay'
import { CrewPlayContext } from '../blob/crewPlayContext'
import { useCrewPlay } from '../blob/useCrewPlay'
import { cardioRecap, crewTotals, tagFor } from '../crew/crew'
import { CrewRow } from '../crew/CrewRow'
import { useToday } from '../workouts/useToday'
import { formatVolume } from '../workouts/summary'
import { weekStartOf } from '../workouts/week'
import { crewRows } from './data'
import { useSeen } from './useSeen'

const SCENES: readonly { kind: SceneKind; label: string }[] = [
  { kind: 'giggle', label: 'Giggle' },
  { kind: 'hello', label: 'Hello' },
  { kind: 'wink', label: 'Wink' },
  { kind: 'wow', label: 'Wow' },
]

const inDomOrder = (a: PlayBlob, b: PlayBlob): number => (a.body.compareDocumentPosition(b.body) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)

/** Which of the two blobs reacts first is a coin flip, as in the scheduler. */
const coin = (): 'a' | 'b' => (Math.random() < 0.5 ? 'a' : 'b')

/** Two neighbouring rows that are both alive; else the last two, which are closest to the buttons. */
function pickRows(blobs: readonly PlayBlob[]): PlayBlob[] {
  const starts = blobs.map((_, i) => i).filter((i) => blobs[i]?.isRunning() && blobs[i + 1]?.isRunning())
  const at = starts[Math.floor(Math.random() * starts.length)] ?? blobs.length - 2
  return blobs.slice(Math.max(at, 0), at + 2)
}

/** M4: the app's crew rows and crew play on five made-up members, with a button for every scene. */
export function CrewStage() {
  const today = useToday()
  const rows = useMemo(() => crewRows(today), [today])
  const totals = crewTotals(rows)
  const reduced = useReducedMotion()
  const prefs = usePrefs()
  const still = reduced || !prefs.livingBlobs
  const [autoPlay, setAutoPlay] = useState(true)
  const rootRef = useRef<HTMLDivElement>(null)
  const seen = useSeen(rootRef, '20%')
  const reasonId = useId()
  const controller = useCrewPlay(rootRef)
  const { contextSafe } = useGSAP({ scope: rootRef })

  // The scheduler keeps its blobs to itself: the stage notes them too, so a button can pick a pair
  const [group] = useState(() => {
    const blobs = new Set<PlayBlob>()
    const play: CrewPlay = {
      register(blob) {
        blobs.add(blob)
        const unregister = controller.register(blob)
        return () => {
          blobs.delete(blob)
          unregister()
        }
      },
      changed: () => controller.changed(),
    }
    return { blobs, play }
  })

  const scene = useRef<Scene | null>(null)
  const cancelScene = () => {
    scene.current?.cancel()
    scene.current = null
  }
  // Read when a scene ends, which can be after the toggle or the motion setting changed
  const mayPlay = useRef(false)

  // Declared after useCrewPlay on purpose: the hook attaches on mount and when motion returns, this has the last word
  useEffect(() => {
    mayPlay.current = autoPlay && !still
    if (still) cancelScene()
    if (!autoPlay) controller.detach()
    else if (!scene.current) controller.attach()
  }, [autoPlay, still, controller])
  useEffect(() => cancelScene, [])

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in the click handler
  const playScene = contextSafe((kind: SceneKind) => {
    cancelScene()
    controller.detach()
    const [upper, lower] = pickRows([...group.blobs].sort(inDomOrder))
    if (!upper || !lower) return
    // This very press made the scheduler glide an automatic scene home; that glide would wipe the new one
    const bodies = [upper.body, lower.body]
    gsap.killTweensOf(bodies)
    gsap.set(bodies, { clearProps: 'transform' })
    const next = buildScene(kind, upper, lower, 'vertical', false, coin())
    if (!next) return
    scene.current = next
    next.timeline.eventCallback('onComplete', () => {
      scene.current = null
      if (mayPlay.current) controller.attach()
    })
  })

  return (
    <div ref={rootRef} className="flex flex-col gap-3">
      <p className="type-body-m text-text-hi">
        <span className="type-label mr-2 text-text-mid">THIS WEEK</span>
        {totals.workouts} workouts · {formatVolume(totals.liftedKg)} kg{cardioRecap(totals.cardioSec)}
      </p>
      <CrewPlayContext value={group.play}>
        {/* The rows have the stage's own colour: pulled out by their padding, so the contents line up */}
        <ul aria-label="Made-up crew" className="-mx-[var(--card-pad-compact)] flex flex-col">
          {rows.map((row) => (
            <li key={row.user_id}>
              <CrewRow row={row} today={today} tag={tagFor(row, today, weekStartOf(today))} showCounts ringReady={seen} animate={seen} />
            </li>
          ))}
        </ul>
      </CrewPlayContext>
      <div className="flex flex-wrap gap-2">
        {SCENES.map(({ kind, label }) => (
          <Button
            key={kind}
            variant="secondary"
            size="s"
            disabled={still}
            aria-describedby={still ? reasonId : undefined}
            onClick={() => {
              playScene(kind)
              announce(label)
            }}
          >
            {label}
          </Button>
        ))}
        <Button variant="ghost" size="s" disabled={still} aria-describedby={still ? reasonId : undefined} onClick={() => setAutoPlay((on) => !on)}>
          Auto play: {autoPlay ? 'on' : 'off'}
        </Button>
      </div>
      {still ? (
        <p id={reasonId} className="type-body-s text-text-low">
          {reduced ? 'Scenes are off because your device asks for reduced motion.' : 'Scenes are off because Animated blobs is switched off.'}
        </p>
      ) : null}
      <p className="type-body-s text-text-low">No ranking: everyone is measured against their own goal.</p>
    </div>
  )
}
