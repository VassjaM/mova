import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { getProgress } from '../../app/pagerProgress'
import { usePanelActive, useShell } from '../../app/ShellContext'
import { whenSplashLeaving } from '../../app/splash'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { useCacheValue } from '../../lib/cacheStore'
import { Flip, gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { useStickyFit } from '../../lib/useStickyFit'
import { useSignedIn } from '../auth/useAuth'
import { CrewPlayContext } from '../blob/crewPlayContext'
import { useCrewPlay } from '../blob/useCrewPlay'
import { useToday } from '../workouts/useToday'
import { isoWeek, weekdayName, weekStartOf } from '../workouts/week'
import { CrewBreakGroup } from './CrewBreakGroup'
import { CrewIntroCard } from './CrewIntroCard'
import { CrewNamesOnly } from './CrewNamesOnly'
import { CrewRow } from './CrewRow'
import { CrewTotals, type CrewMoment } from './CrewTotals'
import { PrivateLine } from './PrivateLine'
import { crewTotals, everyoneMet, sortMembers, sortNamesOnly, tagFor, viewerShares, weekRangeLabel, withOwnPending, type CrewRow as Member } from './crew'
import { breakGroupOpen, crewRevealed, markCrewRevealed, setBreakGroupOpen } from './reveal'
import { CREW_INTRO_VERSION, crewIntroStore, crewMomentStore, isNetworkFresh, useCrew, useOwnPendingCardioSec, useOwnPendingDates } from './useCrew'

/** Last update shown as "10:24", with the weekday when it was not today (spec 08 §4.1 status line). */
function updatedText(at: number, today: string): string {
  const date = new Date(at)
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const day = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
  return day === today ? time : `${weekdayName(day)} ${time}`
}

/** How long the gold line stays in its "play" state before it is plain static text (spec 08 CW6). */
const MOMENT_PLAY_MS = 4000
const STATUS_STALE_MS = 10 * 60_000

/** Crew dashboard (spec 08 §4.1): totals, everyone's progress toward their own goal, no ranking. */
export function CrewPanel() {
  const { userId, profile } = useSignedIn()
  const { openSheet } = useShell()
  const active = usePanelActive('crew')
  const reduced = useReducedMotion()
  const today = useToday()
  const weekStart = weekStartOf(today)
  const crew = useCrew(userId, weekStart, active)
  const introCache = useCacheValue(crewIntroStore, userId)
  const momentCache = useCacheValue(crewMomentStore, userId)
  const [breakOpen, setBreakOpen] = useState(breakGroupOpen)
  const rootRef = useRef<HTMLDivElement>(null)
  const introRef = useRef<HTMLDivElement>(null)
  // The crew blobs as a group: BL8 hop now, play scenes later. It only ever sees blob handles, never crew data
  const crewPlay = useCrewPlay(rootRef)

  const rawRows = crew.rows
  const hasData = rawRows !== null
  const sharing = rawRows ? viewerShares(rawRows) : profile.show_on_dashboard
  const showCounts = !crew.staleWeek

  // Your own pending (offline) workouts count in your row, exactly like Today's ring
  const pendingDates = useOwnPendingDates(userId, weekStart, crew.at)
  const pendingCardioSec = useOwnPendingCardioSec(userId, weekStart, crew.at)
  const rows = useMemo(() => (rawRows ? withOwnPending(rawRows, pendingDates, pendingCardioSec) : null), [rawRows, pendingDates, pendingCardioSec])
  const sorted = useMemo(() => (rows && sharing ? sortMembers(rows, today, weekStart) : null), [rows, sharing, today, weekStart])
  const namesOnly = useMemo(() => (rows && !sharing ? sortNamesOnly(rows) : null), [rows, sharing])

  // Totals and the crew moment come from the server rows only (a pending workout is not in them)
  const othersShare = !!rawRows?.some((r) => !r.is_me && r.shares === true)
  const totals = useMemo(() => (rawRows ? crewTotals(rawRows) : null), [rawRows])
  const showTotals = sharing && showCounts && othersShare && totals !== null
  const met = showTotals && rawRows ? everyoneMet(rawRows) : false

  // ---------- CW1: the first reveal of the app session ----------
  const [reveal, setReveal] = useState(false)
  const [entranceDone, setEntranceDone] = useState(crewRevealed)
  useEffect(() => {
    if (!active || !hasData || crewRevealed()) return
    let cancelled = false
    void whenSplashLeaving().then(() => {
      if (cancelled || crewRevealed()) return
      markCrewRevealed()
      setReveal(true)
    })
    return () => {
      cancelled = true
    }
  }, [active, hasData])
  // Hide the blocks until CW1 starts, so they do not flash in their final state first
  const hidden = hasData && !crewRevealed() && !reveal
  const hideStyle = hidden ? { opacity: 0 } : undefined
  const counted = crewRevealed() || reveal

  const played = useRef(false)
  const { contextSafe } = useGSAP(
    () => {
      const root = rootRef.current
      if (!root || !reveal || played.current) return
      played.current = true
      const totalsEl = root.querySelector<HTMLElement>('[data-reveal="totals"]')
      const rowEls = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal="row"]'))
      const afterEls = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal="after"]'))
      const everything = [totalsEl, ...rowEls, ...afterEls].filter((el): el is HTMLElement => el !== null)
      const done = () => setEntranceDone(true)
      // Reduced motion and the names-only list: opacity only, all at once
      if (reduced || !sharing) {
        gsap.fromTo(everything, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity', onComplete: done })
        return
      }
      const { rowY, rowDelays, totalsAfter } = sequence.crew
      const lastDelay = rowDelays[rowDelays.length - 1] ?? 0
      const enter = (el: HTMLElement, delay: number) =>
        gsap.fromTo(el, { opacity: 0, y: rowY }, { opacity: 1, y: 0, duration: duration.base, delay, ease: ease.snappy, clearProps: 'opacity,transform' })
      if (totalsEl) enter(totalsEl, 0)
      const start = totalsEl ? totalsAfter : 0
      rowEls.forEach((el, i) => enter(el, start + (rowDelays[Math.min(i, rowDelays.length - 1)] ?? 0)))
      afterEls.forEach((el) => enter(el, start + lastDelay))
      // Everything else (CW6) waits until the entrance has ended
      gsap.delayedCall(start + lastDelay + duration.base, done)
    },
    { dependencies: [reveal, reduced], scope: rootRef },
  )

  // ---------- CW2 / CW5: Flip when the order changes while Crew is visible ----------
  const orderIds = sorted ? [...sorted.active, ...sorted.resting].map((r) => r.user_id) : []
  const orderKey = orderIds.join('|')
  const committedIds = useRef<string[]>([])
  const flipState = useRef<Flip.FlipState | null>(null)
  const canAnimate = active && crewRevealed() && !hidden

  // ---------- CW2: a row that leaves the main list fades out first (spec 10 §7.1) ----------
  // While it leaves, the old list stays on screen; the new data (and one Flip of everything) follow after the fade.
  const activeRows = sorted?.active ?? null
  const activeKey = activeRows ? activeRows.map((r) => r.user_id).join('|') : ''
  // The whole derived view is frozen during a leave (not only the list), so nobody shows in two places
  const currentView = { sorted, totals: showTotals ? totals : null, alone: rows !== null && rows.length === 1 }
  type View = typeof currentView
  const [prevActive, setPrevActive] = useState<Member[] | null>(activeRows)
  const [prevView, setPrevView] = useState<View>(currentView)
  const [leaving, setLeaving] = useState<{ frozen: Member[]; view: View; goneIds: string[]; key: string } | null>(null)
  let leavingNow = leaving
  if (activeRows !== prevActive) {
    setPrevActive(activeRows)
    setPrevView(currentView)
    if (leaving && leaving.key !== activeKey) {
      // A newer refresh lands during a leave: finish it instantly, then show the new data
      leavingNow = null
      setLeaving(null)
    } else if (!leaving && prevActive && activeRows && canAnimate && Number.isInteger(getProgress())) {
      const goneIds = prevActive.filter((r) => !activeRows.some((x) => x.user_id === r.user_id)).map((r) => r.user_id)
      if (goneIds.length > 0) {
        leavingNow = { frozen: prevActive, view: prevView, goneIds, key: activeKey }
        setLeaving(leavingNow)
      }
    }
  }
  const listRows = leavingNow ? leavingNow.frozen : (activeRows ?? [])
  const view = leavingNow ? leavingNow.view : currentView
  const leavingKey = leaving?.key
  useGSAP(
    () => {
      const root = rootRef.current
      if (!leaving || !root) return
      const els = leaving.goneIds.map((id) => root.querySelector<HTMLElement>(`[data-flip-id="${id}"]`)).filter((el): el is HTMLElement => el !== null)
      if (els.length === 0) {
        queueMicrotask(() => setLeaving(null))
        return
      }
      gsap.to(els, {
        opacity: 0,
        duration: duration.fast,
        ease: ease.snappy,
        onComplete: () => {
          // One Flip for the whole refresh: old positions now, new data in the next commit
          flipState.current = Flip.getState(root.querySelectorAll('[data-flip-id]'))
          committedIds.current = leaving.frozen.map((r) => r.user_id)
          setLeaving(null)
        },
      })
    },
    { dependencies: [leavingKey], scope: rootRef, revertOnUpdate: true },
  )
  // Read the old positions now: during render the DOM still shows the previous order
  // Flip's "First" step has to read the refs and the DOM before React commits the new order; it is guarded
  // (`!flipState.current`), so it runs once per change.
  /* oxlint-disable react/refs */
  const orderChanged = orderKey !== committedIds.current.join('|') && committedIds.current.length > 0
  if (orderChanged && canAnimate && !flipState.current && !leavingNow && rootRef.current) {
    flipState.current = Flip.getState(rootRef.current.querySelectorAll('[data-flip-id]'))
  }
  /* oxlint-enable react/refs */
  useLayoutEffect(() => {
    const root = rootRef.current
    const state = flipState.current
    const before = committedIds.current
    flipState.current = null
    committedIds.current = orderIds
    // Never while the pager is between two panels: the data is simply applied (CW2b)
    if (!root || !state || !Number.isInteger(getProgress())) return
    if (reduced) {
      // Moved rows crossfade instead of travelling
      const moved = orderIds.filter((id, i) => before.indexOf(id) !== i)
      const els = moved.map((id) => root.querySelector<HTMLElement>(`[data-flip-id="${id}"]`)).filter((el): el is HTMLElement => el !== null)
      if (els.length) gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
      return
    }
    Flip.from(state, {
      targets: root.querySelectorAll('[data-flip-id]'),
      duration: duration.base,
      ease: ease.soft,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, y: sequence.crew.rowY }, { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy, clearProps: 'opacity,transform' }),
    })
  })

  // ---------- CW6 / CW6b: the crew moment ----------
  const [playing, setPlaying] = useState(false)
  const storedThisWeek = momentCache?.weekStart === weekStart
  const fresh = isNetworkFresh(crew.at)
  useEffect(() => {
    if (!hasData || crew.staleWeek || !fresh) return
    if (met) {
      // Fresh data, Crew visible, entrance finished, not shown this week yet
      if (active && entranceDone && !storedThisWeek) {
        crewMomentStore.set(userId, { weekStart })
        // The play flag follows the once-per-week store write in this effect; the store must not be written during render.
        // oxlint-disable-next-line react/set-state-in-effect
        setPlaying(true)
      }
    } else if (storedThisWeek) {
      // It no longer holds: forget it, so reaching it again this week plays it again (spec 08 N4)
      crewMomentStore.clear()
      setPlaying(false)
    }
  }, [hasData, crew.staleWeek, fresh, met, active, entranceDone, storedThisWeek, userId, weekStart])
  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => setPlaying(false), MOMENT_PLAY_MS)
    return () => window.clearTimeout(timer)
  }, [playing])
  // BL8: the blobs hop once while the gold letters build (same trigger, so once per week per device)
  useEffect(() => {
    if (playing) crewPlay.hop()
  }, [playing, crewPlay])
  const moment: CrewMoment = met && storedThisWeek ? (playing ? 'play' : 'static') : 'off'

  // ---------- intro card (CW5) ----------
  const showIntro = sharing && hasData && (introCache === null || (introCache.v ?? 1) < CREW_INTRO_VERSION)
  // contextSafe only wraps this handler; the refs are read when the event fires, not during render.
  // oxlint-disable-next-line react/refs
  const dismissIntro = contextSafe(() => {
    const finish = () => {
      if (canAnimate && rootRef.current) flipState.current = Flip.getState(rootRef.current.querySelectorAll('[data-flip-id]'))
      crewIntroStore.set(userId, { dismissed: true, v: CREW_INTRO_VERSION })
    }
    const card = introRef.current
    if (!card) return finish()
    gsap.to(card, { opacity: 0, scale: reduced ? 1 : 0.98, duration: duration.fast, ease: ease.snappy, onComplete: finish })
  })

  const toggleBreak = () => {
    setBreakGroupOpen(!breakOpen)
    setBreakOpen(!breakOpen)
  }
  const openMember = (username: string) => openSheet('member', username)

  const statusLine =
    // The stale line only needs to be right when Crew re-renders (refresh, activation); no clock is wanted.
    // oxlint-disable-next-line react/purity
    crew.at !== null && (crew.offline || Date.now() - crew.at > STATUS_STALE_MS)
      ? `${crew.offline ? 'Offline · updated' : 'Updated'} ${updatedText(crew.at, today)}`
      : null

  const { week } = isoWeek(weekStart)
  const alone = rows !== null && rows.length === 1

  return (
    <CrewPlayContext value={crewPlay}>
      <div ref={rootRef} className="px-safe pt-safe">
        {/* Container for the Crew layout query (index.css); only from medium up, so phones get no containment */}
        <div className="panel-frame flex flex-col gap-[var(--stack-gap)] medium:[container-type:inline-size]">
          <header>
            <p className="type-label text-text-mid">
              WEEK {week} · {weekRangeLabel(weekStart)}
            </p>
            <h1 id="title-crew" tabIndex={-1} className="type-display-title text-text-hi">
              CREW
            </h1>
          </header>

          {crew.status === 'loading' ? (
            <div className="flex flex-col gap-[var(--stack-gap)]" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-18 rounded-l bg-surface-1" />
              ))}
            </div>
          ) : null}
          {crew.status === 'offline' || crew.status === 'invalidWeek' ? (
            <div className="flex flex-col items-start gap-3">
              <p className="type-body-m text-text-mid">{crew.status === 'invalidWeek' ? "Couldn't load your crew. Check your phone's date." : "Can't load your crew. Check your connection."}</p>
              <Button variant="secondary" size="m" onClick={crew.retry}>
                TRY AGAIN
              </Button>
            </div>
          ) : null}

          {rows && !sharing && namesOnly ? (
            <div data-reveal="after" style={hideStyle} className="flex flex-col gap-[var(--stack-gap)]">
              <CrewNamesOnly rows={namesOnly} onOpenSelf={() => openMember(profile.username)} onSettings={() => openSheet('profile')} />
              {alone ? <AloneCard admin={profile.role === 'admin'} onInvite={() => openSheet('invites')} /> : null}
            </div>
          ) : null}

          {rows && sharing && sorted ? (
            <CrewLayout
              aside={
                <>
                  {showIntro ? (
                    <div ref={introRef}>
                      <CrewIntroCard onDismiss={dismissIntro} onSettings={() => openSheet('profile')} />
                    </div>
                  ) : null}

                  {view.totals ? (
                    <div data-reveal="totals" style={hideStyle}>
                      <CrewTotals totals={view.totals} moment={moment} counted={counted} animate={canAnimate} />
                    </div>
                  ) : null}

                </>
              }
            >
              <ul className="card-grid">
                {listRows.map((row) => (
                  <li key={row.user_id} data-flip-id={row.user_id} data-reveal="row" style={hideStyle}>
                    <CrewRow
                      row={row}
                      today={today}
                      tag={showCounts ? tagFor(row, today, weekStart) : null}
                      showCounts={showCounts}
                      ringReady={!hidden}
                      animate={canAnimate}
                      onOpen={() => openMember(row.username)}
                    />
                  </li>
                ))}
              </ul>

              {view.alone ? (
                <div data-flip-id="alone" data-reveal="after" style={hideStyle}>
                  <AloneCard admin={profile.role === 'admin'} onInvite={() => openSheet('invites')} />
                </div>
              ) : null}

              {view.sorted && view.sorted.resting.length > 0 ? (
                <div data-flip-id="break" data-reveal="after" style={hideStyle}>
                  <CrewBreakGroup rows={view.sorted.resting} open={breakOpen} onToggle={toggleBreak} onOpenMember={openMember} />
                </div>
              ) : null}

              {view.sorted && view.sorted.hidden.length > 0 ? (
                <div data-flip-id="private" data-reveal="after" style={hideStyle}>
                  <PrivateLine rows={view.sorted.hidden} />
                </div>
              ) : null}
            </CrewLayout>
          ) : null}

          {statusLine ? <p className="type-body-s text-text-low">{statusLine}</p> : null}
        </div>
      </div>
    </CrewPlayContext>
  )
}

/**
 * Wrappers for the wide Crew layout (spec 15 §5.4, C1). They are `display: contents`, so on phones and in a narrow frame the
 * children sit exactly where they did; the grid and the sticky aside live in index.css, inside a container query.
 * Mounted together with the sharing fragment, so useStickyFit finds its element.
 */
function CrewLayout({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  const asideRef = useRef<HTMLDivElement>(null)
  useStickyFit(asideRef)
  return (
    <div className="crew-layout contents">
      <div ref={asideRef} className="crew-aside contents">
        {aside}
      </div>
      <div className="crew-main contents">{children}</div>
    </div>
  )
}

function AloneCard({ admin, onInvite }: { admin: boolean; onInvite: () => void }) {
  return (
    <Card>
      <div className="flex flex-col items-start gap-3">
        <p className="type-body-m text-text-hi">It's just you so far.</p>
        {admin ? (
          <Button variant="secondary" size="m" onClick={onInvite}>
            INVITE A FRIEND
          </Button>
        ) : (
          <p className="type-body-s text-text-mid">Invites come from the admin.</p>
        )}
      </div>
    </Card>
  )
}
