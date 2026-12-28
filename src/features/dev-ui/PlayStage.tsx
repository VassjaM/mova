import { useCallback, useEffect, useRef, useState } from 'react'
import { buildScene, pickScene, type Axis, type BlobHandle, type Scene, type SceneKind } from '../../animations/blobMotion'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { useGSAP } from '../../lib/gsap'
import { sequence } from '../../lib/motion'
import type { BlobPose } from '../blob/mood'
import { Caption, Note } from './Section'

// Fake crew: nothing here touches data. Rows are 40 px like Crew, the line is 24 px like "Also in the crew".
const BLOBS = [
  { id: 'bea', name: 'Bea', size: 'm' },
  { id: 'alex', name: 'Alex', size: 'm' },
  { id: 'dana', name: 'Dana', size: 'm' },
  { id: 'ana', name: 'Ana', size: 'xs' },
  { id: 'jo', name: 'Jo', size: 'xs' },
] as const

type BlobId = (typeof BLOBS)[number]['id']

// Neighbours: a is above (or left of) b
const PAIRS: { label: string; a: BlobId; b: BlobId; axis: Axis }[] = [
  { label: 'Bea and Alex', a: 'bea', b: 'alex', axis: 'vertical' },
  { label: 'Alex and Dana', a: 'alex', b: 'dana', axis: 'vertical' },
  { label: 'Ana and Jo (line)', a: 'ana', b: 'jo', axis: 'horizontal' },
]

const SCENES: { kind: SceneKind; label: string }[] = [
  { kind: 'hello', label: 'Hello' },
  { kind: 'wink', label: 'Wink' },
  { kind: 'wow', label: 'Wow' },
  { kind: 'giggle', label: 'Giggle' },
]

const SLOW = 0.2

/** Demo of the Crew play scenes (spec 16 §6.3) on fake rows, before the real scheduler exists. */
export function PlayStage() {
  const reduced = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const bodies = useRef<Partial<Record<BlobId, HTMLElement | null>>>({})
  const sceneRef = useRef<Scene | null>(null)
  const [poses, setPoses] = useState<Partial<Record<BlobId, BlobPose | null>>>({})
  const [pairIndex, setPairIndex] = useState(0)
  const [auto, setAuto] = useState(false)
  const [slow, setSlow] = useState(false)
  const [last, setLast] = useState('')

  const handle = useCallback((id: BlobId): BlobHandle | null => {
    const body = bodies.current[id]
    return body ? { body, setPose: (pose) => setPoses((p) => ({ ...p, [id]: pose })) } : null
  }, [])

  // contextSafe: scenes started from buttons or timers are killed when the stage unmounts
  const { contextSafe } = useGSAP({ scope: rootRef })
  // contextSafe only wraps this handler; the refs are read when the event fires, not during render.
  // oxlint-disable-next-line react/refs
  const run = contextSafe((kind: SceneKind, pair: (typeof PAIRS)[number]) => {
    const a = handle(pair.a)
    const b = handle(pair.b)
    if (!a || !b) return
    sceneRef.current?.cancel() // one scene at a time
    const scene = buildScene(kind, a, b, pair.axis, reduced)
    sceneRef.current = scene
    if (scene) {
      scene.timeline.timeScale(slow ? SLOW : 1)
      setLast(`${kind}: ${pair.label}`)
    }
  })

  // Auto: random scene and pair every few seconds
  useEffect(() => {
    if (!auto || reduced) return
    let timer = 0
    const next = () => {
      const [min, max] = sequence.blob.play.autoGap
      timer = window.setTimeout(() => {
        run(pickScene(), PAIRS[Math.floor(Math.random() * PAIRS.length)])
        next()
      }, (min + Math.random() * (max - min)) * 1000)
    }
    next()
    return () => window.clearTimeout(timer)
  }, [auto, reduced, run])

  // Leaving the stage or turning on reduced motion ends a running scene and restores the faces
  useEffect(() => {
    return () => sceneRef.current?.cancel()
  }, [])
  useEffect(() => {
    if (reduced) sceneRef.current?.cancel()
  }, [reduced])
  useEffect(() => {
    sceneRef.current?.timeline.timeScale(slow ? SLOW : 1)
  }, [slow])

  const blobRow = (id: BlobId) => {
    const blob = BLOBS.find((b) => b.id === id)!
    return (
      <div key={id} className="flex items-center gap-3">
        <span ref={(el) => void (bodies.current[id] = el)} data-blob-body className="inline-block">
          <Avatar username={blob.name.toLowerCase()} size={blob.size} animated expression={poses[id] ?? undefined} />
        </span>
        <span className="type-title-s text-text-hi">{blob.name}</span>
      </div>
    )
  }

  const pair = PAIRS[pairIndex]
  return (
    // .mo-slow slows the library's pose morph with the GSAP scene
    <div ref={rootRef} className={slow ? 'mo-slow flex flex-col gap-3' : 'flex flex-col gap-3'}>
      <Caption>Crew play stage</Caption>
      <Note>
        Neighbours look at each other (eyes and body), one reacts, then both return. Pick a pair, then a scene. Under
        reduced motion there are no scenes, as in the app.
      </Note>
      <div className="flex flex-col gap-4 rounded-l bg-surface-1 p-4">
        <div className="flex flex-col gap-4">{(['bea', 'alex', 'dana'] as const).map(blobRow)}</div>
        <div className="flex items-center gap-6">{(['ana', 'jo'] as const).map(blobRow)}</div>
      </div>

      <Caption>Pair</Caption>
      <div className="flex flex-wrap gap-2">
        {PAIRS.map((p, i) => (
          <Button key={p.label} size="s" variant={i === pairIndex ? 'primary' : 'secondary'} aria-pressed={i === pairIndex} onClick={() => setPairIndex(i)}>
            {p.label}
          </Button>
        ))}
      </div>
      <Caption>Scene</Caption>
      <div className="flex flex-wrap gap-2">
        {SCENES.map(({ kind, label }) => (
          <Button key={kind} size="s" variant="secondary" disabled={reduced} onClick={() => run(kind, pair)}>
            {label}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="s" variant={auto ? 'primary' : 'secondary'} aria-pressed={auto} disabled={reduced} onClick={() => setAuto((v) => !v)}>
          Auto {auto ? 'on' : 'off'}
        </Button>
        <Button size="s" variant={slow ? 'primary' : 'secondary'} aria-pressed={slow} onClick={() => setSlow((v) => !v)}>
          Slow motion {slow ? 'on' : 'off'}
        </Button>
      </div>
      {reduced ? <Note>Reduced motion is on: no scenes.</Note> : last ? <Note>Last: {last}</Note> : null}
    </div>
  )
}
