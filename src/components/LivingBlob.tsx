import { useContext, useEffect, useId, useRef, useState, type PointerEvent, type Ref } from 'react'
import { useReducedMotion } from '../animations/useReducedMotion'
import { ShellContext } from '../app/ShellContext'
import type { TabId } from '../app/tabs'
import { registerBlob, type BlobRegistration } from '../features/blob/blobRegistry'
import { CrewPlayContext } from '../features/blob/crewPlayContext'
import type { BlobPose, Mood } from '../features/blob/mood'
import { createMoment, isMomentMood, restingFace } from '../features/blob/moment'
import { useGazeFollow } from '../features/blob/useGazeFollow'
import { wakeBlob } from '../features/blob/useOwnMood'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'
import { usePrefs } from '../lib/prefs'
import { Avatar, type AvatarSize } from './Avatar'

const blob = sequence.blob

/** A one-off cheer (BL7): hop with a happy face, optionally a "wow" beat first (records on the summary). */
export interface CheerCue {
  /** Seconds before the cheer starts. */
  delay: number
  /** Seconds after the cue starts when `wow` replaces the face for `wowHold`. */
  wowAt?: number
}

export interface LivingBlobProps {
  /** Seed. Empty or missing renders a plain circle: no button, no mood. */
  username?: string
  size: AvatarSize
  /** The data face this blob holds (spec 16 section 5). Taps and cheers show on top and return to it. */
  mood?: Mood
  /** Makes the blob a real button with tap reactions; the text is its accessible name (spec 16 section 9.1). */
  label?: string
  /** The panel the blob lives in: it only runs while that tab is committed and no sheet covers it. Omit for sheets and pages. */
  panel?: TabId
  /** Your own blob takes a running slot first when more blobs are on screen than the cap allows. */
  own?: boolean
  /** Crew only: the list this blob belongs to. Blobs are play neighbours (and hop together) inside the Crew panel; the key carries no data. */
  playList?: string
  ring?: boolean
  /** Fires one cheer when it changes to a new cue. */
  cheer?: CheerCue | null
  /** Chrome blobs (sidebar footer) stay still while any sheet is open, whatever panel they sit in (spec 15 A4). */
  pauseUnderSheet?: boolean
}

/**
 * A blob that is alive while it is seen (spec 16 section 8): idle loop from the library, paused off screen /
 * hidden / covered / over the cap, still when "Animated blobs" is off or Reduced Motion is on.
 * With a `label` it is a real button: press squashes it, a tap hops with a happy face, then a wink, rapid taps giggle.
 * Our motion runs on the wrapper (`transform`, composited); the library animates the SVG itself.
 */
export function LivingBlob({ username, size, mood = 'idle', label, panel, own = false, playList, ring = false, cheer = null, pauseUnderSheet = false }: LivingBlobProps) {
  const rootRef = useRef<HTMLElement>(null)
  const bodyRef = useRef<HTMLSpanElement>(null)
  const descId = useId()
  const prefs = usePrefs()
  const reduced = useReducedMotion()
  const shell = useContext(ShellContext)
  const crewPlay = useContext(CrewPlayContext)
  const still = !prefs.livingBlobs || reduced
  const covered = (panel !== undefined && shell !== null && (shell.tab !== panel || shell.sheetOpen)) || (pauseUnderSheet && shell?.sheetOpen === true)
  const allowed = !still && !covered

  const [running, setRunning] = useState(false)
  // A tap or cheer face on top of the data face; null = show the data face
  const [reaction, setReaction] = useState<BlobPose | null>(null)
  // A face from the crew hop or play scene (never data); null = none
  const [playPose, setPlayPose] = useState<BlobPose | null>(null)
  // Latest values for timer callbacks that outlive a render
  const live = useRef({ running, still })
  useEffect(() => {
    live.current = { running, still }
  })

  // Big blobs only, fine pointer only, only while running (own lazy chunk)
  useGazeFollow(rootRef, { size, running, still, seed: username })

  // BL12: happy and wink are short moments on top of the resting idle face; only while running and moving
  const [moment, setMoment] = useState(false)
  const momentMood = isMomentMood(mood)
  useEffect(() => {
    if (!momentMood || !running || still) return
    const cycle = createMoment(blob.moment, setMoment)
    cycle.start()
    return cycle.stop
  }, [momentMood, running, still])

  const registration = useRef<BlobRegistration | null>(null)
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const entry = registerBlob(el, { own, notify: setRunning })
    registration.current = entry
    return () => {
      entry.unregister()
      registration.current = null
    }
  }, [own, username])
  useEffect(() => {
    registration.current?.setAllowed(allowed)
  }, [allowed, username])

  // Crew blobs hand the group only a handle: wrapper, pose setter, running state (spec 16 section 6.3)
  useEffect(() => {
    const body = bodyRef.current
    if (!crewPlay || !playList || !body) return
    return crewPlay.register({ list: playList, body, setPose: setPlayPose, isRunning: () => live.current.running })
  }, [crewPlay, playList, username])
  useEffect(() => {
    crewPlay?.changed()
  }, [crewPlay, running])

  const tap = useRef({
    down: null as { x: number; y: number } | null,
    cancelled: false,
    cycle: 0,
    last: -Infinity,
    times: [] as number[],
    motion: null as gsap.core.Timeline | gsap.core.Tween | null,
    hold: null as gsap.core.Tween | null,
    cheer: null as gsap.core.Timeline | null,
  })

  const { contextSafe } = useGSAP({ scope: rootRef })

  // Shows a reaction face for reactHold, then falls back to the data face
  const holdPose = (pose: BlobPose) => {
    const t = tap.current
    setReaction(pose)
    t.hold?.kill()
    t.hold = gsap.delayedCall(blob.reactHold, () => setReaction(null))
  }
  const killMotion = () => {
    const t = tap.current
    t.motion?.kill()
    t.cheer?.kill()
    t.motion = null
    t.cheer = null
  }

  // BL3: press. Pose to wow at once; the squash only with motion (reduced and "off" change the pose only)
  // contextSafe only wraps this handler; the refs are read when the event fires, not during render.
  // oxlint-disable-next-line react/refs
  const onPointerDown = contextSafe((event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return
    const t = tap.current
    t.down = { x: event.clientX, y: event.clientY }
    t.cancelled = false
    t.hold?.kill()
    killMotion()
    setReaction('wow')
    if (still || !bodyRef.current) return
    t.motion = gsap.to(bodyRef.current, {
      scaleX: blob.pressSquash[0],
      scaleY: blob.pressSquash[1],
      transformOrigin: '50% 100%',
      duration: duration.press,
      ease: ease.snappy,
    })
  })

  // BL3c: the finger travelled (a swipe starts), or the browser took the touch over
  // contextSafe only wraps this handler; the refs are read when the event fires, not during render.
  // oxlint-disable-next-line react/refs
  const cancelPress = contextSafe(() => {
    const t = tap.current
    if (!t.down) return
    t.down = null
    t.cancelled = true
    setReaction(null)
    if (still || !bodyRef.current) return
    t.motion = gsap.to(bodyRef.current, { scaleX: 1, scaleY: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'transform' })
  })
  const onPointerMove = (event: PointerEvent) => {
    const down = tap.current.down
    if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > blob.cancelMove) cancelPress()
  }

  // Released on the blob: the click follows at once. Touch fires pointerleave right after pointerup, so the press must be over by then
  const onPointerUp = () => {
    tap.current.down = null
  }

  // BL4 / BL5 / BL6: the tap itself (a pointer click or Enter / Space)
  // contextSafe only wraps this handler; the refs are read when the event fires, not during render.
  // oxlint-disable-next-line react/refs
  const onClick = contextSafe((event: { detail: number; timeStamp: number }) => {
    const t = tap.current
    t.down = null
    // A click that still arrives after a cancelled press is not a tap (keyboard clicks have detail 0)
    if (t.cancelled && event.detail > 0) {
      t.cancelled = false
      return
    }
    const now = event.timeStamp / 1000
    if (now - t.last > blob.cycleReset) t.cycle = 0
    t.last = now
    t.times = [...t.times.filter((time) => now - time <= blob.rapidWindow), now]
    const giggle = t.times.length >= blob.rapidTaps
    if (giggle) t.times = []
    // 1st happy, 2nd wink, then happy again; a giggle is always happy
    const pose: BlobPose = giggle || t.cycle !== 1 ? 'happy' : 'wink'
    t.cycle += 1
    // BL6: a sleepy blob wakes for the rest of the session
    if (mood === 'sleepy') wakeBlob()
    holdPose(pose)
    const body = bodyRef.current
    if (still || !body) return
    killMotion()
    gsap.set(body, { transformOrigin: '50% 100%' })
    const tl = gsap.timeline()
    tl.to(body, { y: blob.hopY, scaleX: blob.hopStretch[0], scaleY: blob.hopStretch[1], duration: duration.fast, ease: ease.snappy })
    tl.to(body, { y: 0, scaleX: 1, scaleY: 1, duration: duration.slow, ease: ease.bouncy, clearProps: 'transform' })
    if (giggle) {
      const steps = blob.wiggle.slice(1)
      tl.to(body, { keyframes: steps.map((rotation) => ({ rotation, duration: duration.base / steps.length, ease: ease.soft })) }, 0)
    }
    t.motion = tl
  })

  // BL7: a cheer on cue. Skipped, not delayed, while the blob is not running (nobody sees the hop)
  useGSAP(
    () => {
      if (!cheer) return
      const t = tap.current
      const tl = gsap.timeline({ delay: cheer.delay })
      tl.call(
        // contextSafe: the hop is created later, but still dies with the component
        contextSafe(() => {
          setReaction('happy')
          const body = bodyRef.current
          if (live.current.still || !live.current.running || !body) return
          gsap.set(body, { transformOrigin: '50% 100%' })
          gsap
            .timeline()
            .to(body, { y: blob.cheerHopY, duration: duration.fast, ease: ease.snappy })
            .to(body, { y: 0, duration: duration.slow, ease: ease.bouncy, clearProps: 'transform' })
        }),
        [],
        0,
      )
      let end: number = blob.reactHold
      if (cheer.wowAt !== undefined) {
        tl.call(() => setReaction('wow'), [], cheer.wowAt)
        tl.call(() => setReaction('happy'), [], cheer.wowAt + blob.wowHold)
        end = Math.max(end, cheer.wowAt + blob.wowHold)
      }
      tl.call(() => setReaction(null), [], end)
      t.cheer = tl
      return () => {
        // Unmount or a new cue: the face falls back to the data face on its own
        tl.kill()
      }
    },
    { dependencies: [cheer], scope: rootRef },
  )

  // Non-interactive blobs (crew rows) are flex boxes, so no line-height strut adds height under the 40 px blob
  const classes = [label ? 'inline-block' : 'inline-flex', 'rounded-full', still ? 'blob-still' : '', running ? '' : 'blob-paused', label ? 'blob-button' : ''].join(' ')
  const face = reaction ?? playPose ?? (moment ? mood : restingFace(mood))

  if (!username?.trim()) return <Avatar size={size} />

  const body = (
    <span ref={bodyRef} data-blob-body className={label ? 'inline-block' : 'flex'}>
      <Avatar username={username} size={size} ring={ring} animated expression={face} />
    </span>
  )

  if (!label) {
    return (
      <span ref={rootRef as Ref<HTMLSpanElement>} className={classes}>
        {body}
      </span>
    )
  }
  return (
    <button
      ref={rootRef as Ref<HTMLButtonElement>}
      type="button"
      aria-label={label}
      aria-describedby={descId}
      className={classes}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={cancelPress}
      onPointerLeave={cancelPress}
      onClick={onClick}
    >
      {body}
      <span id={descId} className="sr-only">
        Tap for a little reaction.
      </span>
    </button>
  )
}
