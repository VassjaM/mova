import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useHorizontalSwipe } from '../../animations/useHorizontalSwipe'
import { COMMIT_RATIO, FLICK_VELOCITY, rubberBand } from '../../animations/gesture'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { markAppReady } from '../../app/splash'
import { Button } from '../../components/Button'
import { MorphLabel } from '../../components/MorphLabel'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { lockDocumentScroll } from '../../lib/scrollLock'
import { chapterOf } from './chapters'
import type { ResolvedSlide, Story } from './engine/types'
import { CloseIcon, NextIcon, PrevIcon, ShareIcon } from './icons'
import { ChapterShape } from './layouts/ChapterShape'
import { SlideView } from './layouts/SlideView'
import type { AnimationRegistry } from './layouts/types'
import { useShareImage } from './share/useShareImage'

export interface WrappedPlayerProps {
  story: Story
  /** Username for the intro avatar: the member's own, or the preview persona's. */
  avatarName: string
  onClose: () => void
  /** The member reached the outro (the real Wrapped stores a "seen" flag). */
  onOutro?: () => void
  initialIndex?: number
  /** Called on every slide change; the page keeps the index in the URL. */
  onIndexChange?: (index: number) => void
  /** Preview override: wins over the OS setting. */
  reducedMotion?: boolean
  /** Preview: content left of the "MOVA · year" mark (the settings button). */
  headerStart?: ReactNode
  /** Preview: keyboard handling off while a panel owns the keys. */
  keyboard?: boolean
  showMissing?: boolean
  /** Preview page: shared images carry a PREVIEW line. */
  sharePreview?: boolean
  /** Preview: the settings panel sits at the right on wide tiers; the frame leaves room for it. */
  panelOpen?: boolean
}

/** Keys that belong to the focused control, not to the story. */
function ownsKey(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.closest('input, textarea, select, [contenteditable]')) return true
  // Focus inside the preview panel: its keys are its own
  if (target.closest('[data-owns-keys]')) return true
  // A focused button keeps Space and Enter
  return (key === ' ' || key === 'Enter') && target.closest('button, a') !== null
}

/** Full-screen story (spec 09 §6.1): progress, tap zones, swipe, buttons and keyboard. */
export function WrappedPlayer({
  story,
  avatarName,
  onClose,
  onOutro,
  initialIndex = 0,
  onIndexChange,
  reducedMotion,
  headerStart,
  keyboard = true,
  showMissing = false,
  sharePreview = false,
  panelOpen = false,
}: WrappedPlayerProps) {
  const osReduced = useReducedMotion()
  const reduced = reducedMotion ?? osReduced
  const count = story.slides.length
  const [index, setIndex] = useState(() => Math.min(Math.max(initialIndex, 0), count - 1))
  const frameRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  // Entrances play on the first view only; a revisited slide shows its final state (spec 09 §8)
  const [seen] = useState(() => new Set<string>())
  const [running] = useState(() => new Set<gsap.core.Animation>())
  const [onceKeys] = useState(() => new Set<string>())
  const registry = useMemo<AnimationRegistry>(
    () => ({
      add: (animation) => {
        running.add(animation)
        animation.eventCallback('onComplete', () => running.delete(animation))
      },
      once: (key) => {
        if (onceKeys.has(key)) return false
        onceKeys.add(key)
        return true
      },
    }),
    [running, onceKeys],
  )

  const slide = story.slides[index]
  // 2027 on: the colour follows the current slide at render, so it is never behind (fast taps, going back)
  const chapter = chapterOf(story.year, slide.id)
  // Whatever sits outside the story card keeps the app colours (index.css); nothing is added without chapters
  const windowProps = chapter ? { 'data-window': true } : {}
  // W2: the slide we just left stays mounted (inert) while it fades out
  const [prevIndex, setPrevIndex] = useState(index)
  const [leaving, setLeaving] = useState<{ slide: ResolvedSlide; dir: number } | null>(null)
  if (prevIndex !== index) {
    setPrevIndex(index)
    setLeaving({ slide: story.slides[prevIndex], dir: Math.sign(index - prevIndex) })
  }
  // Where the finger released the outgoing slide (W3 hands its position over to W2)
  const releaseXRef = useRef(0)
  const play = !seen.has(slide.id)
  useEffect(() => {
    seen.add(slide.id)
    // Navigating finishes the running entrances at once (interruption rule)
    return () => {
      running.forEach((animation) => animation.progress(1))
      running.clear()
    }
  }, [slide.id, seen, running])
  const onSettled = useCallback(() => {}, [])
  // The share image waits for the entrance to end (spec 09 §6.7)
  const [settledId, setSettledId] = useState<string | null>(null)
  const share = useShareImage({ enabled: !story.demo, slide, theme: story.theme, year: story.year, settledId, preview: sharePreview })
  const last = index === count - 1
  const first = index === 0

  const goTo = useCallback(
    (target: number) => {
      const next = Math.min(Math.max(target, 0), count - 1)
      setIndex((current) => (current === next ? current : next))
    },
    [count],
  )
  const step = useCallback((delta: number) => setIndex((current) => Math.min(Math.max(current + delta, 0), count - 1)), [count])

  // W12: the frame fades out, then the page navigates (a second call while it runs is ignored)
  const closingRef = useRef(false)
  const close = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    const frame = frameRef.current
    if (!frame) return onClose()
    gsap.to(frame, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: onClose })
  }, [onClose])

  // REPLAY starts a new playthrough: entrances and the one-shot haptic run again (spec 09 §8)
  const replay = useCallback(() => {
    seen.clear()
    onceKeys.clear()
    goTo(0)
  }, [seen, onceKeys, goTo])

  // The callback is read through a ref, so a new function identity never re-fires the effect
  const onIndexChangeRef = useRef(onIndexChange)
  useEffect(() => {
    onIndexChangeRef.current = onIndexChange
  })
  useEffect(() => {
    onIndexChangeRef.current?.(index)
  }, [index])

  // The seen flag counts once the outro is on screen
  useEffect(() => {
    if (last) onOutro?.()
  }, [last, onOutro])

  // The first view is committed: the launch splash may leave (spec 04)
  useEffect(() => {
    markAppReady()
  }, [])

  // The page behind must not scroll; focus moves into the story so keys and VoiceOver start here
  useEffect(() => {
    const unlock = lockDocumentScroll()
    frameRef.current?.focus({ preventScroll: true })
    return unlock
  }, [])

  useEffect(() => {
    if (!keyboard) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (ownsKey(event.target, event.key)) return
      switch (event.key) {
        case 'ArrowRight':
        case 'PageDown':
          step(1)
          break
        case ' ':
          step(event.shiftKey ? -1 : 1)
          break
        case 'ArrowLeft':
        case 'PageUp':
          step(-1)
          break
        case 'Home':
          goTo(0)
          break
        case 'End':
          goTo(count - 1)
          break
        case 'Escape':
          close()
          break
        default:
          return
      }
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keyboard, step, goTo, count, close])

  // Swipe (spec 09 §7): the slide follows the finger, a commit moves on, otherwise it snaps back
  const currentEl = () => stageRef.current?.querySelector<HTMLElement>('[data-slide="current"]') ?? null
  const swipe = useHorizontalSwipe({
    enabled: true,
    onStart: () => {
      const el = currentEl()
      if (el) gsap.killTweensOf(el)
    },
    onMove: (dx) => {
      const el = currentEl()
      const width = stageRef.current?.clientWidth ?? 1
      if (!el || reduced) return
      // Rubber band where there is no slide to go to
      const blocked = (dx > 0 && first) || (dx < 0 && last)
      const x = blocked ? rubberBand(dx, width) : dx
      releaseXRef.current = x
      gsap.set(el, { x })
    },
    onEnd: ({ dx, velocity, cancelled }) => {
      const el = currentEl()
      const width = stageRef.current?.clientWidth ?? 1
      const far = Math.abs(dx) >= COMMIT_RATIO * width
      const flick = Math.abs(velocity) >= FLICK_VELOCITY
      // A flick decides by its own direction when the finger did not travel far
      const direction = far ? Math.sign(dx) : flick ? Math.sign(velocity) : 0
      const delta = direction < 0 ? 1 : direction > 0 ? -1 : 0
      const target = index + delta
      if (!cancelled && delta !== 0 && target >= 0 && target < count) {
        goTo(target)
        return
      }
      releaseXRef.current = 0
      if (el) gsap.to(el, { x: 0, duration: reduced ? 0 : duration.base, ease: ease.snappy, clearProps: 'transform' })
    },
  })

  const position = `${index + 1} / ${count}`

  const shareButton = (className: string) =>
    story.demo ? null : (
      <Button
        variant="ghost"
        size="s"
        className={className}
        aria-label="Share this slide as an image"
        {...windowProps}
        icon={<ShareIcon />}
        loading={share.loading}
        onClick={share.onShare}
      >
        <MorphLabel active={share.saved} idle={share.armed ? 'TAP TO SHARE' : 'SHARE'} done="SAVED" />
      </Button>
    );

  // W1: the frame fades in on open
  useGSAP(
    () => {
      if (frameRef.current) gsap.from(frameRef.current, { opacity: 0, duration: reduced ? duration.fast : duration.base, ease: ease.snappy })
    },
    { dependencies: [] },
  )

  // W2 (and the hand-over of W3): outgoing fades and travels out, incoming follows after inDelay.
  // Reduced motion: both crossfade at once, no travel, the progress segment is instant.
  useGSAP(
    () => {
      const stage = stageRef.current
      if (!leaving || !stage) return
      const shift = sequence.wrapped.slideShift
      const outEl = stage.querySelector<HTMLElement>('[data-slide="leaving"]')
      const inEl = stage.querySelector<HTMLElement>('[data-slide="current"]')
      const fromX = releaseXRef.current
      releaseXRef.current = 0
      // An older exit must not clear a newer outgoing slide
      const done = () => setLeaving((current) => (current === leaving ? null : current))
      if (reduced) {
        if (outEl) gsap.to(outEl, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: done })
        else done()
        if (inEl) gsap.from(inEl, { opacity: 0, duration: duration.fast, ease: ease.snappy })
        return
      }
      if (outEl) {
        gsap.fromTo(
          outEl,
          { x: fromX, opacity: 1 },
          { x: -leaving.dir * shift + fromX, opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: done },
        )
      } else done()
      if (inEl) {
        gsap.from(inEl, { x: leaving.dir * shift, opacity: 0, duration: duration.base, ease: ease.snappy, delay: sequence.wrapped.inDelay })
      }
      // The progress segment fills on the way forward; going back it empties instantly
      if (leaving.dir > 0) {
        const fill = frameRef.current?.querySelectorAll<HTMLElement>('[data-progress-fill]')[index]
        if (fill) gsap.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: duration.base, ease: ease.snappy })
      }
    },
    { scope: stageRef, dependencies: [leaving] },
  )

  return (
    <section
      ref={frameRef}
      tabIndex={-1}
      aria-roledescription="story"
      aria-label={`Your ${story.year} Wrapped`}
      data-panel={panelOpen ? '' : undefined}
      data-chapter={chapter ?? undefined}
      className="wrapped-frame fixed inset-0 z-[var(--z-sheet)] bg-bg text-text-hi outline-none medium:data-[panel]:right-[var(--aside-w)]"
    >
      {/* Landscape phone: ‹ and › move to the sides of the stage, the position moves up next to the mark.
          Wide tiers: ‹ and › sit beside the column, the position and SHARE centre below it; from 760 px tall
          the column becomes a 9:16 card (wrapped-grid sizes it, spec 15 §5.8). */}
      <div className="wrapped-grid mx-auto flex h-full w-full max-w-[var(--column-max)] flex-col px-safe pt-safe pb-safe short:grid short:max-w-none short:grid-cols-[3rem_minmax(0,1fr)_3rem] short:grid-rows-[auto_auto_minmax(0,1fr)] short:gap-x-2 medium:grid medium:max-w-[calc(var(--column-max)+8rem)] medium:grid-cols-[4rem_1fr_auto_auto_1fr_4rem] medium:grid-rows-[auto_auto_minmax(0,1fr)_4rem] medium:px-0">
        {/* Card edge on story-stage: a decoration behind the progress, the header and the stage. With chapters it
            also holds the shape, and below story-stage it fills the frame */}
        {chapter ? (
          <div
            aria-hidden="true"
            data-wrapped-card
            className="pointer-events-none absolute inset-0 -z-10 overflow-hidden story-stage:relative story-stage:col-start-2 story-stage:col-span-4 story-stage:row-start-1 story-stage:row-span-3 story-stage:rounded-xl story-stage:border story-stage:border-line story-stage:bg-bg"
          >
            <ChapterShape chapter={chapter} />
          </div>
        ) : (
          <div
            aria-hidden="true"
            data-wide-only
            className="pointer-events-none col-start-2 col-span-4 row-start-1 row-span-3 hidden rounded-xl border border-line bg-bg story-stage:block"
          />
        )}
        {/* Progress: the "3 / 9" label is the accessible position. On the story card the progress and the header need their
            own rows, or the grid puts them below the card (as in the 2026 edition, which stays as released) */}
        <div aria-hidden="true" className={`flex gap-1 short:col-span-3 medium:col-span-4 medium:col-start-2 story-stage:mx-5 story-stage:mt-4 ${chapter ? 'story-stage:row-start-1' : ''}`}>
          {story.slides.map((s, i) => (
            <span key={s.id} className="relative h-1 flex-1 overflow-hidden rounded-full bg-primary-20">
              <span
                data-progress-fill
                className="absolute inset-0 origin-left bg-primary-text"
                style={{ transform: `scaleX(${i <= index ? 1 : 0})` }}
              />
            </span>
          ))}
        </div>

        <div className={`mt-2 flex items-center gap-2 short:col-span-3 short:mt-1 medium:col-span-4 medium:col-start-2 story-stage:mx-5 ${chapter ? 'story-stage:row-start-2' : ''}`}>
          {headerStart}
          <span className="type-label-s text-text-low">MOVA · {story.year}</span>
          <span aria-hidden="true" className="type-label-s hidden text-text-mid short:inline">
            {position}
          </span>
          {story.demo ? (
            <span aria-hidden="true" className="type-label-s rounded-full border border-text-hi px-2 py-0.5 text-text-hi">
              DEMO · SAMPLE DATA
            </span>
          ) : null}
          <span className="ml-auto hidden short:inline-flex">{shareButton('')}</span>
          <Button variant="ghost" size="icon" className="short:ml-0 ml-auto story-stage:fixed story-stage:top-[var(--page-top)] story-stage:right-[var(--page-x)]" aria-label="Close Wrapped" icon={<CloseIcon />} onClick={close} {...windowProps} />
        </div>

        <div
          ref={stageRef}
          className="relative min-h-0 flex-1 [touch-action:pan-y_pinch-zoom] short:col-start-2 short:row-start-3 medium:col-span-4 medium:col-start-2 medium:row-start-3 story-stage:overflow-clip story-stage:rounded-b-xl"
          onPointerDown={swipe.onPointerDown}
          onPointerMove={swipe.onPointerMove}
          onPointerUp={swipe.onPointerUp}
          onPointerCancel={swipe.onPointerCancel}
          onClickCapture={swipe.onClickCapture}
        >
          {/* Tap zones: left 30 % back, right 70 % forward. Not focusable: the buttons are the accessible controls */}
          <div aria-hidden="true" className="absolute inset-0 flex">
            <div className="h-full w-[30%] hover:cursor-pointer" onClick={() => step(-1)} />
            <div className="h-full w-[70%] hover:cursor-pointer" onClick={() => step(1)} />
          </div>

          {leaving ? (
            <div
              key={`leaving-${leaving.slide.id}`}
              data-slide="leaving"
              inert
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 py-4 short:py-2 story-stage:px-5"
            >
              <SlideView
                slide={leaving.slide}
                theme={story.theme}
                year={story.year}
                avatarName={avatarName}
                onReplay={() => {}}
                onDone={() => {}}
                play={false}
                reduced={reduced}
                delay={0}
                registry={registry}
                onSettled={onSettled}
              />
            </div>
          ) : null}

          <div
            key={slide.id}
            data-slide="current"
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${count}`}
            className="pointer-events-none absolute inset-0 py-4 short:py-2 story-stage:px-5"
          >
            {story.demo ? <span className="sr-only">Demo with sample data.</span> : null}
            <SlideView
              slide={slide}
              theme={story.theme}
              year={story.year}
              avatarName={avatarName}
              showMissing={showMissing}
              onReplay={replay}
              onDone={close}
              play={play}
              reduced={reduced}
              delay={leaving ? (reduced ? 0 : sequence.wrapped.inDelay) : duration.base}
              registry={registry}
              onSettled={() => setSettledId(slide.id)}
            />
          </div>
        </div>

        <div className="flex h-12 items-center gap-1 short:contents medium:contents">
          <Button variant="ghost" size="icon" aria-label="Previous slide" {...windowProps} className="short:col-start-1 short:row-start-3 short:self-center medium:col-start-1 medium:row-start-3 medium:justify-self-center medium:self-center medium:bg-surface-2 medium:hover:bg-surface-3 medium:active:bg-surface-3" icon={<PrevIcon />} disabled={first} onClick={() => step(-1)} />
          <span aria-live="off" {...windowProps} className="type-label-s text-text-mid short:hidden medium:mr-2 medium:col-start-3 medium:row-start-4 medium:flex medium:h-12 medium:items-center medium:self-end">
            {position}
          </span>
          <span className="flex-1 short:hidden medium:hidden" />
          {shareButton('short:hidden medium:col-start-4 medium:row-start-4 medium:mb-1 medium:self-end')}
          <span className="flex-1 short:hidden medium:hidden" />
          {last ? (
            <span className="size-12 short:col-start-3 short:row-start-3 medium:col-start-6 medium:row-start-3" aria-hidden="true" />
          ) : (
            <Button variant="ghost" size="icon" aria-label="Next slide" {...windowProps} className="short:col-start-3 short:row-start-3 short:self-center medium:col-start-6 medium:row-start-3 medium:justify-self-center medium:self-center medium:bg-surface-2 medium:hover:bg-surface-3 medium:active:bg-surface-3" icon={<NextIcon />} onClick={() => step(1)} />
          )}
        </div>

        {/* Polite announcement of the slide that just appeared */}
        <div className="sr-only" role="status" aria-live="polite">
          {story.demo ? 'Demo with sample data. ' : ''}
          {slide.announcement}
        </div>
        <div className="sr-only" role="status" aria-live="polite">
          {share.announcement}
        </div>
        {/* Keyboard hint: story card and mouse only (spec 15 W-7) */}
        <p aria-hidden="true" data-wide-only {...windowProps} className="type-label-s hidden text-text-low story-stage:fixed story-stage:inset-x-0 story-stage:bottom-2 story-stage:text-center story-stage:fine-pointer:block">
          ← → TO MOVE · ESC TO CLOSE
        </p>
        {share.errorShown ? (
          <p className="type-body-s absolute inset-x-0 bottom-16 text-center text-text-mid">Couldn't create the image.</p>
        ) : null}
      </div>
    </section>
  )
}
