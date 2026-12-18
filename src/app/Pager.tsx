import { useLayoutEffect, useRef, type ReactNode } from 'react'
import {
  AXIS_LOCK_PX,
  AXIS_MAX_ANGLE_DEG,
  CLICK_SUPPRESS_MS,
  COMMIT_RATIO,
  EDGE_ZONE,
  FLICK_VELOCITY,
  clamp,
  createVelocityTracker,
  rubberBand,
  settleDuration,
} from '../animations/gesture'
import { useReducedMotion } from '../animations/useReducedMotion'
import { gsap } from '../lib/gsap'
import { useLayoutTier } from '../lib/layout'
import { duration, ease, sequence } from '../lib/motion'
import { setProgress } from './pagerProgress'
import { getSaved, setActiveTab, setSaved, snapshotActive } from './scrollMemory'
import { useShellInternals, type NavSource } from './ShellContext'
import { TABS, type TabId } from './tabs'

// The swipe state machine here has a twin in src/animations/useHorizontalSwipe.ts (used by the focus
// screen): when you change a gesture constant or rule, change both until the Pager moves onto the hook.
interface PagerProps {
  panels: Record<TabId, ReactNode>
  /** True while a sheet is open: gestures are ignored (spec 02 §6.8). */
  locked: boolean
}

type PagerMode = 'swipe' | 'static'
type Phase = 'idle' | 'pending' | 'dragging' | 'ignored'

const AXIS_TAN = Math.tan((AXIS_MAX_ANGLE_DEG * Math.PI) / 180)
const LAST_INDEX = TABS.length - 1
// Text editing and nested horizontal scrollers keep their own gestures (spec 02 §4.2)
const IGNORE_TARGET_SELECTOR = '[data-pager-ignore], input, textarea, select, [contenteditable]'

/** Fractional position with rubber-band damping past either end (spec 02 §4.4). */
function dampPosition(rawP: number, w: number): number {
  if (rawP < 0) return -rubberBand(-rawP * w, w) / w
  if (rawP > LAST_INDEX) return LAST_INDEX + rubberBand((rawP - LAST_INDEX) * w, w) / w
  return rawP
}

interface PagerControls {
  /** Make `index` the in-flow panel: restore its scroll position, offset the others (spec 02 §3.3). */
  swap(index: number): void
  /** Compact swipes; medium / expanded show one area at a time with no transforms (spec 03 §5.4). */
  setMode(mode: PagerMode): void
  /** Move the track to a committed tab without a swipe (tap slide, or instant). */
  goTo(index: number, source: NavSource): void
}

/**
 * Three panels side by side on one track. Horizontal swipes use raw pointer events
 * (spec 02 §4.1 allows this; the behaviour is the contract, not the library).
 */
export function Pager({ panels, locked }: PagerProps) {
  const { index, goToTab, navSourceRef } = useShellInternals()
  const viewportRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<PagerControls | null>(null)
  const reduced = useReducedMotion()
  const mode: PagerMode = useLayoutTier() === 'compact' ? 'swipe' : 'static'

  // Latest props for the long-lived gesture handlers
  const latest = useRef({ index, locked, reduced, goToTab, mode })
  useLayoutEffect(() => {
    latest.current = { index, locked, reduced, goToTab, mode }
  })

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const track = trackRef.current
    if (!viewport || !track) return

    const setTrackX = gsap.quickSetter(track, 'x', 'px') as (value: number) => void
    const width = () => viewport.clientWidth
    const currentX = () => Number(gsap.getProperty(track, 'x'))
    const currentP = () => (width() > 0 ? -currentX() / width() : 0)
    const emit = () => setProgress(currentP())

    let tween: gsap.core.Tween | null = null
    const killTween = () => {
      tween?.kill()
      tween = null
    }

    // A fresh mount starts at the top of every tab (the shell may have been left for /dev/ui)
    TABS.forEach((tab) => setSaved(tab.id, 0))

    const panels = () => Array.from(track.children) as HTMLElement[]

    // Inactive panels have zero height and show their content through a translateY: at the live
    // scroll position, their saved one. Saved values are clamped to what the content still allows.
    const applyOffsets = (activeIndex: number) => {
      const y = window.scrollY
      // An inactive panel has no end padding, but it will have once it is active again
      const end = parseFloat(getComputedStyle(panels()[activeIndex]).paddingBottom) || 0
      panels().forEach((panel, i) => {
        // Static mode has no transforms at all (sticky elements need no transformed ancestor)
        const isStatic = latest.current.mode === 'static'
        if (i === activeIndex) {
          if (isStatic) gsap.set(panel, { clearProps: 'transform' })
          else gsap.set(panel, { y: 0 })
          return
        }
        const tab = TABS[i].id
        const clamped = Math.min(getSaved(tab), Math.max(0, panel.scrollHeight + end - window.innerHeight))
        setSaved(tab, clamped)
        if (isStatic) gsap.set(panel, { clearProps: 'transform' })
        else gsap.set(panel, { y: y - clamped })
      })
    }

    // Gesture state
    let phase: Phase = 'idle'
    let pointerId = -1
    let startX = 0
    let startY = 0
    let startP = 0
    let lastRawP = 0
    const tracker = createVelocityTracker()

    // A touch that does not become a horizontal drag must not leave the track between two panels
    const resumeSettle = () => {
      if (tween) tween.resume()
      else if (Math.abs(currentP() - latest.current.index) > 0.001) settleTo(latest.current.index, 0)
    }

    const settleTo = (target: number, velocityPxPerS: number) => {
      killTween()
      const targetX = -target * width()
      const remaining = Math.abs(currentX() - targetX)
      tween = gsap.to(track, {
        x: targetX,
        // Reduced: finish the user's own movement quickly, no long travel
        duration: latest.current.reduced
          ? duration.fast
          : settleDuration(remaining, velocityPxPerS, duration.base, duration.slow),
        ease: latest.current.reduced ? ease.snappy : ease.drawer,
        onUpdate: emit,
        onComplete: emit,
      })
    }

    // A swipe that started on a card or button must not also open it
    const armClickSuppression = () => {
      const suppress = (event: Event) => {
        event.preventDefault()
        event.stopPropagation()
        cleanup()
      }
      const cleanup = () => {
        viewport.removeEventListener('click', suppress, true)
        window.clearTimeout(timer)
      }
      const timer = window.setTimeout(cleanup, CLICK_SUPPRESS_MS)
      viewport.addEventListener('click', suppress, true)
    }

    const endDrag = () => {
      delete viewport.dataset.dragging
      phase = 'idle'
    }

    const release = (cancelled: boolean, releaseX: number, releaseTime: number) => {
      // Finger velocity -> panel direction (positive = towards the next panel). Cancel: distance rule only
      tracker.add(releaseX, releaseTime)
      const v = cancelled ? 0 : -tracker.velocity(releaseTime)
      const s = Math.round(startP)
      const p = lastRawP
      let target: number
      if (Math.abs(v) >= FLICK_VELOCITY) {
        target = v > 0 ? Math.ceil(p) : Math.floor(p) // a flick goes where the finger was going
      } else if (p - s >= COMMIT_RATIO) {
        target = s + 1
      } else if (s - p >= COMMIT_RATIO) {
        target = s - 1
      } else {
        target = s
      }
      target = clamp(clamp(target, s - 1, s + 1), 0, LAST_INDEX)

      endDrag()
      armClickSuppression()
      // URL, aria-current and inert update now, not at the end of the tween
      if (target !== latest.current.index) latest.current.goToTab(TABS[target].id, 'swipe')
      settleTo(target, v)
    }

    const onPointerDown = (event: PointerEvent) => {
      // A new primary touch is a new gesture: recovers from a lost pointerup/pointercancel
      if (event.isPrimary && phase !== 'idle') endDrag()
      if (phase !== 'idle') {
        // A second finger: abort an undecided gesture, ignore it during a drag
        if (event.pointerId !== pointerId && phase === 'pending') phase = 'ignored'
        return
      }
      if (event.pointerType === 'mouse') return // desktop uses the bar and keys
      if (latest.current.mode === 'static') return // wide tiers: the side nav is the one model
      if (latest.current.locked) return
      pointerId = event.pointerId
      const target = event.target instanceof Element ? event.target : null
      const inEdge = event.clientX < EDGE_ZONE || event.clientX > window.innerWidth - EDGE_ZONE
      if (inEdge || target?.closest(IGNORE_TARGET_SELECTOR)) {
        phase = 'ignored'
        return
      }
      // A running settle only pauses: it resumes if this touch turns into a scroll or a tap,
      // and is killed at the axis lock if it becomes a swipe
      tween?.pause()
      startP = currentP()
      lastRawP = startP
      startX = event.clientX
      startY = event.clientY
      tracker.reset()
      tracker.add(event.clientX, event.timeStamp)
      phase = 'pending'
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return
      if (phase === 'pending') {
        const dx = event.clientX - startX
        const dy = event.clientY - startY
        if (Math.hypot(dx, dy) < AXIS_LOCK_PX) return
        if (Math.abs(dy) <= Math.abs(dx) * AXIS_TAN) {
          phase = 'dragging'
          killTween()
          startP = currentP()
          viewport.dataset.dragging = ''
          // Rebase so the track starts exactly under the finger (no jump at the lock)
          startX = event.clientX
          // The user may have scrolled since the last swap: show the neighbours at their own spots
          snapshotActive()
          applyOffsets(latest.current.index)
        } else {
          phase = 'ignored' // the browser scrolls vertically; the axis never changes mid-gesture
          resumeSettle()
          return
        }
      }
      if (phase !== 'dragging') return
      tracker.add(event.clientX, event.timeStamp)
      const w = width()
      const rawP = startP - (event.clientX - startX) / w
      lastRawP = rawP
      // Past either end the overshoot is damped, never a hard wall
      const shown = dampPosition(rawP, w)
      setTrackX(-shown * w)
      setProgress(shown)
    }

    const onPointerEnd = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return
      if (phase === 'dragging') release(event.type === 'pointercancel', event.clientX, event.timeStamp)
      else {
        phase = 'idle'
        resumeSettle()
      }
    }

    // WebKit may still pan the panel vertically during a locked horizontal drag: stop that
    // (only while dragging; in `pending` native vertical scroll must win)
    const onTouchMove = (event: TouchEvent) => {
      if (phase === 'dragging' && event.cancelable) event.preventDefault()
    }

    const onVisibility = () => {
      if (document.hidden && phase === 'dragging') {
        endDrag()
        settleTo(Math.round(startP), 0)
      }
    }

    let lastWidth = width()
    const resizeObserver = new ResizeObserver(() => {
      // Rotation / resize: realign without animation. A height-only change must not cut a settle
      if (latest.current.mode === 'static' || width() === lastWidth) return
      lastWidth = width()
      // Rotation mid-swipe: the gesture ends as ignored, its start position is stale
      if (phase === 'dragging' || phase === 'pending') {
        phase = 'ignored'
        delete viewport.dataset.dragging
      }
      killTween()
      setTrackX(-latest.current.index * width())
      emit()
      // Content height may have changed with the width
      applyOffsets(latest.current.index)
    })

    controlsRef.current = {
      setMode(next) {
        // A tier change never animates; a swipe in progress ends as ignored (spec 03 §12)
        if (phase === 'dragging' || phase === 'pending') {
          phase = 'ignored'
          delete viewport.dataset.dragging
        }
        killTween()
        if (next === 'static') {
          gsap.set(track, { clearProps: 'transform' })
          applyOffsets(latest.current.index)
          setProgress(latest.current.index)
        } else {
          lastWidth = width()
          setTrackX(-latest.current.index * width())
          emit()
          applyOffsets(latest.current.index)
        }
      },
      swap(next) {
        // Runs before paint, after React moved data-active / inert: one frame, no intermediate state
        setActiveTab(TABS[next].id)
        applyOffsets(next) // re-clamp the saved positions against each panel's own content
        // 'auto' = instant here: no global scroll-behavior: smooth exists (spec 02 §3.2)
        window.scrollTo({ top: getSaved(TABS[next].id), behavior: 'auto' })
        // Read back: the browser may have clamped it. The others mirror the new position
        setSaved(TABS[next].id, window.scrollY)
        applyOffsets(next)
      },
      goTo(target, source) {
        // The swipe already runs its own settle; a tab change mid-drag waits for the release
        if (source === 'swipe' || phase === 'dragging') return
        killTween()
        if (latest.current.mode === 'static') {
          // One area at a time: the swap already put the incoming one at its own scroll position
          setProgress(target)
          if (source === 'tap') {
            gsap.fromTo(track.children[target], { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
          }
          return
        }
        if (source === 'tap' && !latest.current.reduced) {
          const steps = Math.max(1, Math.ceil(Math.abs(target - currentP()) - 1e-6))
          tween = gsap.to(track, {
            x: -target * width(),
            duration: steps >= 2 ? sequence.pager.tapTwoSteps : sequence.pager.tapOneStep,
            ease: ease.drawer,
            onUpdate: emit,
            onComplete: emit,
          })
          return
        }
        // key / pop / initial, or reduced motion: jump
        setTrackX(-target * width())
        emit()
        if (source === 'tap') {
          // Reduced: a short fade tells where the new panel came from
          const incoming = track.children[target]
          if (incoming) {
            gsap.fromTo(incoming, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
          }
        }
      },
    }

    viewport.addEventListener('pointerdown', onPointerDown)
    viewport.addEventListener('pointermove', onPointerMove)
    viewport.addEventListener('pointerup', onPointerEnd)
    viewport.addEventListener('pointercancel', onPointerEnd)
    viewport.addEventListener('touchmove', onTouchMove, { passive: false })
    document.addEventListener('visibilitychange', onVisibility)
    resizeObserver.observe(viewport)

    return () => {
      viewport.removeEventListener('pointerdown', onPointerDown)
      viewport.removeEventListener('pointermove', onPointerMove)
      viewport.removeEventListener('pointerup', onPointerEnd)
      viewport.removeEventListener('pointercancel', onPointerEnd)
      viewport.removeEventListener('touchmove', onTouchMove)
      document.removeEventListener('visibilitychange', onVisibility)
      resizeObserver.disconnect()
      killTween()
      controlsRef.current = null
      delete viewport.dataset.dragging
    }
  }, [])

  // Tier change: switch between swipe and static before paint
  useLayoutEffect(() => {
    controlsRef.current?.setMode(mode)
  }, [mode])

  // A committed tab change: slide for a tap, jump otherwise (spec 02 §4.6)
  useLayoutEffect(() => {
    const source = navSourceRef.current
    navSourceRef.current = 'pop'
    controlsRef.current?.swap(index)
    controlsRef.current?.goTo(index, source)
  }, [index, navSourceRef])

  return (
    <main ref={viewportRef} className="pager-viewport" data-mode={mode}>
      <div ref={trackRef} className="pager-track">
        {TABS.map((tab, i) => (
          <section
            key={tab.id}
            id={`panel-${tab.id}`}
            aria-labelledby={`title-${tab.id}`}
            className="pager-panel"
            data-active={i === index ? '' : undefined}
            // Stay rendered (visible mid-swipe) but unreachable by focus, clicks and screen readers
            inert={i !== index}
          >
            {panels[tab.id]}
          </section>
        ))}
      </div>
    </main>
  )
}
