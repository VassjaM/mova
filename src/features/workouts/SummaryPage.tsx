import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { markAppReady, whenSplashLeaving } from '../../app/splash'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { LivingBlob, type CheerCue } from '../../components/LivingBlob'
import { MorphLabel } from '../../components/MorphLabel'
import { TextField } from '../../components/TextField'
import { gsap, SplitText, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { usePrefs } from '../../lib/prefs'
import { readCatalogCache } from '../exercises/catalog'
import { useSignedIn } from '../auth/useAuth'
import { summaryMood, type SummaryMood } from '../blob/summaryMood'
import { markWorkoutSaved } from '../goals/saveEvent'
import { entryAt, formatKg, refreshBodyWeightOnce, useBodyWeightLog } from '../profile/bodyWeight'
import { NewRecords, type RecordRow } from '../progress/NewRecords'
import { EMPTY_BESTS, workoutRecords } from '../progress/records'
import { cardioPartsOfDraft } from '../cardio/meta'
import { distanceParts, formatEntryTime, formatIntensity, totalTimeParts } from '../cardio/format'
import { paceFor } from '../cardio/pace'
import { applyWorkoutToRecords, loadRecords, recordsAreStale, recordsStore } from '../progress/useRecords'
import { clearDraft, totalSets, updateDraft, useDraft, type WorkoutDraft } from './draft'
import { buildOutboxItem, buildPayload, discardOutboxItem, readOutbox, retryItem, saveToOutbox, type SendResult } from './outbox'
import { cardioContext, formatCardioEntry, formatValues } from './suggest'
import {
  durationMinutes,
  cardioSeconds,
  exerciseCount,
  formatDurationTile,
  formatVolume,
  hasBodyweightSets,
  isCardioOnly,
  strengthSetCount,
  vsLastTime,
  workoutTimes,
  workoutVolume,
} from './summary'
import { draftTitle } from './title'
import { useWeekLock } from './useWeekLock'
import { deviceTimeZone, localDateIn, shortDate, weekLabel, weekStartOf } from './week'

const rejectionOf = (id: string): string => readOutbox().find((i) => i.payload.id === id)?.error ?? 'rejected'

// Return / Done closes the keyboard and never saves (spec 14 §5.4)
const closeKeyboardOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur()
}

type Outcome = { kind: 'idle' } | { kind: 'saved' } | { kind: 'pending'; id: string } | { kind: 'unstored' } | { kind: 'rejected'; error: string; id: string }

/**
 * Your blob in the header (spec 16 section 5.4, BL7): cheers once with the headline words, with a "wow" beat when NEW RECORDS starts.
 * The cue is sent once, after the splash lets go; later changes (the records cache refreshing) never replay it.
 */
function SummaryBlob({ username, mood, wowAt }: { username: string; mood: SummaryMood; wowAt: number | undefined }) {
  const [cheer, setCheer] = useState<CheerCue | null>(null)
  const latestWowAt = useRef(wowAt)
  useEffect(() => {
    latestWowAt.current = wowAt
  })
  useEffect(() => {
    if (!mood.cheer) return
    let cancelled = false
    void whenSplashLeaving().then(() => {
      if (!cancelled) setCheer({ delay: sequence.focus.headlineDelay, wowAt: latestWowAt.current })
    })
    return () => {
      cancelled = true
    }
  }, [mood.cheer])
  return <LivingBlob username={username} size="l" mood={mood.face} label="Your blob" own cheer={cheer} />
}

function StatTile({ label, unit, value, format, delay, animate, wide, count = true }: { label: string; unit: string; value: number; format: (n: number) => string; delay: number; animate: boolean; wide?: boolean; count?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const numberRef = useRef<HTMLSpanElement>(null)
  const final = format(value)
  // The entrance plays once; a later value change (body weight refresh) only swaps the text
  const played = useRef(false)

  useGSAP(
    () => {
      const tile = ref.current
      const number = numberRef.current
      if (!tile || !number) return
      number.textContent = final
      if (!animate || played.current) return
      // F18: the tile enters, its number counts up and ends on the exact value
      const counter = { v: 0 }
      let cancelled = false
      gsap.set(tile, { opacity: 0, y: sequence.focus.statY })
      // C8: a pace never counts up (it would read as getting slower); its tile just fades in
      number.textContent = count ? format(0) : final
      void whenSplashLeaving().then(() => {
        if (cancelled) return
        played.current = true
        gsap.to(tile, { opacity: 1, y: 0, duration: duration.base, delay, ease: ease.snappy })
        if (!count) return
        gsap.to(counter, {
          v: value,
          duration: duration.emphasis,
          delay,
          ease: ease.snappy,
          onUpdate: () => {
            number.textContent = format(Math.round(counter.v))
          },
          onComplete: () => {
            number.textContent = final
          },
        })
      })
      return () => {
        cancelled = true
      }
    },
    { dependencies: [value, animate, final], scope: ref },
  )

  return (
    <div ref={ref} role="group" aria-label={`${label} ${final} ${unit}`.trim()} className={wide ? 'col-span-2' : ''}>
      <div className="flex items-baseline gap-2" aria-hidden="true">
        <span ref={numberRef} className="type-display-l tabular text-text-hi">
          {final}
        </span>
        {unit ? <span className="type-label text-text-mid">{unit}</span> : null}
      </div>
      <p className="type-label text-text-mid" aria-hidden="true">
        {label}
      </p>
    </div>
  )
}

/** /workout/summary (spec 06 §4.6): numbers, "vs last time", title, note and SAVE. */
export default function SummaryPage() {
  const { userId, profile } = useSignedIn()
  const current = useDraft(userId)
  // SAVE clears the draft; the screen keeps showing the frozen copy until it navigates away
  const [frozen, setFrozen] = useState<WorkoutDraft | null>(null)
  const draft = frozen ?? current
  const lock = useWeekLock(draft)
  const prefs = usePrefs()
  const navigate = useNavigate()
  const location = useLocation()
  const reduced = useReducedMotion()
  const lockSwitch = (location.state as { lockSwitch?: boolean } | null)?.lockSwitch === true
  const log = useBodyWeightLog(userId, { refresh: false })
  const [finishedAt] = useState(() => new Date())
  // All-time bests from before this workout, frozen at mount: SAVE folds the workout into the cache,
  // and the records would vanish (spec 07 §4.6)
  const [bests, setBests] = useState(() => recordsStore.get(userId)?.byExercise ?? null)
  const [saving, setSaving] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' })
  const headlineRef = useRef<HTMLHeadingElement>(null)
  const rootRef = useRef<HTMLElement>(null)

  useEffect(() => {
    markAppReady()
    document.title = 'Summary · MOVA'
    refreshBodyWeightOnce(userId)
  }, [userId])

  // A cache older than this app session refreshes once; NEW RECORDS updates in place (spec 07 §4.6)
  useEffect(() => {
    if (frozen || !navigator.onLine || (bests !== null && !recordsAreStale(userId))) return
    let alive = true
    void loadRecords(userId).then((ok) => {
      if (alive && ok) setBests(recordsStore.get(userId)?.byExercise ?? null)
    })
    return () => {
      alive = false
    }
  }, [userId, frozen]) // eslint-disable-line react-hooks/exhaustive-deps

  // The week closed under the focus screen: land on the headline; the notice below is announced
  useEffect(() => {
    if (lockSwitch) headlineRef.current?.focus({ preventScroll: true })
  }, [lockSwitch])

  const closed = lock !== 'open'
  const rewardMotion = !closed && !reduced

  // F18: headline words rise inside a mask (normal mode, full motion only)
  useGSAP(
    () => {
      const h = headlineRef.current
      if (!h || !rewardMotion) return
      let cancelled = false
      const split = SplitText.create(h, { type: 'words', mask: 'words' })
      gsap.set(split.words, { yPercent: 100 })
      void whenSplashLeaving().then(() => {
        if (cancelled) return
        gsap.to(split.words, { yPercent: 0, duration: duration.base, stagger: duration.stagger, ease: ease.snappy })
      })
      return () => {
        cancelled = true
      }
    },
    { dependencies: [rewardMotion], scope: rootRef },
  )

  if (!draft) return <Navigate to="/today" replace />

  const sets = totalSets(draft) // entries of every kind: nothing logged yet when 0
  const strengthSets = strengthSetCount(draft)
  const cardioOnly = isCardioOnly(draft)
  const cardioSec = cardioSeconds(draft)
  const cardioParts = cardioPartsOfDraft(draft.exercises)
  // The body weight in effect at the workout's date counts (spec 07 §9.7); none = only added weight
  const bodyEntry = entryAt(log.entries, draft.workoutDate ?? localDateIn(draft.timeZone ?? deviceTimeZone(), new Date()))
  const volume = workoutVolume(draft, bodyEntry?.kg ?? null)
  const times = workoutTimes(draft, prefs.showTimes, finishedAt)
  const minutes = times ? durationMinutes(times.startedAt, times.finishedAt) : null
  const showDurationTile = prefs.showTimes && minutes !== null
  const groups = readCatalogCache(userId)?.groups ?? []
  const filled = draft.exercises.filter((e) => e.sets.length > 0)
  const recordRows: RecordRow[] = bests
    ? filled
        .map((e) => ({ exerciseId: e.exerciseId, name: e.name, records: workoutRecords(bests[e.exerciseId] ?? EMPTY_BESTS, e.sets, e.kind, e.allowsAddedWeight, e.cardioMetric) }))
        .filter((row) => row.records.length > 0)
    : []
  // Totals (spec 12 §6.3): strength and mixed keep their tiles (mixed adds CARDIO), cardio only shows TIME / DISTANCE / PACE
  interface Tile { key: string; label: string; unit: string; value: number; format: (n: number) => string; wide?: boolean; count?: boolean }
  const tiles: Tile[] = []
  if (cardioOnly) {
    tiles.push({ key: 'time', label: 'TIME', unit: '', value: cardioSec, format: (n) => formatEntryTime(n), wide: true })
    const withDistance = cardioParts.filter((p) => p.distanceM)
    const only = cardioParts.length === 1 && withDistance.length === 1 ? withDistance[0] : null
    if (only?.distanceM) {
      // pace of the entries that have a distance (an entry without one must not skew it)
      const entries = filled.flatMap((e) => (e.name === only.name ? e.sets.filter((s) => s.distanceM) : []))
      const dist = entries.reduce((n, s) => n + (s.distanceM ?? 0), 0)
      const secs = entries.reduce((n, s) => n + (s.durationSec ?? 0), 0)
      const unit = distanceParts(dist, only.metric).unit.toUpperCase()
      tiles.push({ key: 'distance', label: 'DISTANCE', unit, value: dist, format: (n) => distanceParts(n, only.metric).value })
      const intensity = formatIntensity(secs, dist, only.metric)
      if (intensity) {
        const speed = paceFor(only.metric) === 'speed'
        const cut = intensity.indexOf(' ')
        tiles.push({ key: 'pace', label: speed ? 'SPEED' : 'PACE', unit: intensity.slice(cut + 1).toUpperCase(), value: secs, format: () => intensity.slice(0, cut), count: false })
      }
    } else {
      tiles.push({ key: 'activities', label: 'ACTIVITIES', unit: '', value: cardioParts.length, format: String })
    }
  } else {
    tiles.push({ key: 'volume', label: 'VOLUME', unit: volume > 0 ? 'KG' : '', value: volume, format: (n) => (volume > 0 ? formatVolume(n) : '–'), wide: !showDurationTile })
  }
  if (showDurationTile) tiles.push({ key: 'duration', label: 'DURATION', unit: formatDurationTile(minutes ?? 0).unit, value: minutes ?? 0, format: (n) => formatDurationTile(n).value })
  if (!cardioOnly) {
    tiles.push({ key: 'sets', label: 'SETS', unit: '', value: strengthSets, format: String })
    tiles.push({ key: 'exercises', label: 'EXERCISES', unit: '', value: exerciseCount(draft), format: String })
    if (cardioSec > 0) {
      const cardioMinutes = Math.round(cardioSec / 60)
      tiles.push({ key: 'cardio', label: 'CARDIO', unit: totalTimeParts(cardioSec).unit, value: cardioMinutes, format: (n) => totalTimeParts(n * 60).value })
    }
  }
  const tileDelay = (i: number) => sequence.focus.headlineDelay + sequence.focus.statDelays[Math.min(i, sequence.focus.statDelays.length - 1)]
  // R2 starts a beat after the last stat tile starts
  const lastTileDelay = tileDelay(tiles.length - 1)
  const blobMood = summaryMood({ closed, sets, hasRecords: recordRows.length > 0 })
  const auto = draftTitle({ title: '', exercises: draft.exercises }, groups)
  const tooLate = lock === 'tooLate'
  const readOnly = closed || outcome.kind !== 'idle'
  const day = draft.workoutDate ? `${shortDate(draft.workoutDate)} · ${weekLabel(draft.workoutDate)}` : ''
  const week = draft.workoutDate ? weekLabel(draft.workoutDate) : ''

  // Leaves for Today as a saved workout: a queued one counts too (spec 07 §9.6). The one-shot event
  // replaces router state, which would survive a reload and replay the goal celebration.
  const goToday = (id: string) => {
    if (draft.workoutDate) markWorkoutSaved(id, weekStartOf(draft.workoutDate))
    navigate('/today', { replace: true, state: { savedId: id } })
  }

  const settle = (result: SendResult, id: string, error?: string) => {
    if (result === 'saved') {
      setOutcome({ kind: 'saved' })
      window.setTimeout(() => goToday(id), sequence.focus.savedHold * 1000)
    } else if (result === 'pending') setOutcome({ kind: 'pending', id })
    else setOutcome({ kind: 'rejected', error: error ?? 'rejected', id })
  }

  const save = async () => {
    if (saving || !draft.workoutDate) return
    setSaving(true)
    setOutcome({ kind: 'idle' })
    setFrozen(draft)
    const payload = buildPayload(draft, { showTimes: prefs.showTimes, finishedAt })
    const item = buildOutboxItem(draft, payload, draftTitle(draft, groups), bodyEntry?.kg ?? null)
    // Queue first, then delete the draft: a crash in between leaves both, which is harmless (same id).
    // When storage refuses the queue write, the draft stays: the workout would live only in memory.
    // The next workout compares against this one at once, also when it is only queued (spec 07 §9.2)
    applyWorkoutToRecords(
      userId,
      filled.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets })),
      draft.workoutDate,
    )
    const { queued, sending } = saveToOutbox(item)
    if (queued) clearDraft()
    const result = await sending
    setSaving(false)
    if (!queued) {
      if (result === 'saved') clearDraft()
      else if (result === 'pending') {
        setOutcome({ kind: 'unstored' })
        return
      }
    }
    // A rejected item keeps its error code in the outbox
    settle(result, payload.id, result === 'rejected' ? rejectionOf(payload.id) : undefined)
  }

  const retry = async (id: string) => {
    setSaving(true)
    const result = await retryItem(id)
    setSaving(false)
    settle(result, id, result === 'rejected' ? rejectionOf(id) : undefined)
  }

  const discard = () => {
    if (outcome.kind === 'rejected') discardOutboxItem(outcome.id)
    clearDraft()
    navigate('/today', { replace: true })
  }

  const back = () => {
    const inApp = (location.state as { inApp?: boolean } | null)?.inApp === true
    if (inApp) navigate(-1)
    else navigate('/workout', { replace: true, state: { inApp: true } })
  }

  return (
    <main ref={rootRef} className="px-safe pt-safe mx-auto flex min-h-svh w-full max-w-[var(--column-max)] flex-col gap-6">
      <div className="flex h-14 items-center">
        {!closed && outcome.kind === 'idle' ? (
          <Button variant="ghost" size="s" onClick={back}>
            ← KEEP GOING
          </Button>
        ) : null}
      </div>

      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 ref={headlineRef} tabIndex={-1} className="type-display-title text-text-hi">
            {closed ? 'WEEK CLOSED.' : 'WORKOUT DONE.'}
          </h1>
          {day ? <p className="type-body-m mt-2 text-text-mid">{day}</p> : null}
          {/* Explains the whole page and its buttons, so it is read first (spec 14 Q4) */}
          {closed ? (
            <p className="type-body-m mt-3 text-text-mid" role={lockSwitch ? 'alert' : undefined}>
              {tooLate ? `Too late to save: ${week} closed more than a week ago.` : `${week} is closed. You can save what you logged or discard it.`}
            </p>
          ) : null}
        </div>
        <SummaryBlob username={profile.username} mood={blobMood} wowAt={recordRows.length > 0 ? lastTileDelay + sequence.progress.recordsAfter - sequence.focus.headlineDelay : undefined} />
      </header>

      {sets === 0 ? (
        <p className="type-body-m text-text-mid">No sets logged.</p>
      ) : (
        <>
          <section aria-label="Totals" className="grid grid-cols-2 gap-x-4 gap-y-6">
            {tiles.map((t, i) => (
              <StatTile key={t.key} label={t.label} unit={t.unit} value={t.value} format={t.format} delay={tileDelay(i)} animate={rewardMotion} wide={t.wide} count={t.count} />
            ))}
          </section>
          {prefs.showTimes && minutes === null && draft.workoutDate ? (
            <p className="type-body-s -mt-3 text-text-low">Spread over several days: no duration.</p>
          ) : null}
          {hasBodyweightSets(draft) ? (
            <p className="type-body-s -mt-3 text-text-low">
              {bodyEntry
                ? `Volume includes your body weight of ${formatKg(bodyEntry.kg)} kg (since ${shortDate(bodyEntry.measuredOn).slice(4)}).`
                : 'Add your body weight in Me → Body weight to count it in volume.'}
            </p>
          ) : null}

          <NewRecords rows={recordRows} full={rewardMotion} startAfter={lastTileDelay + sequence.progress.recordsAfter} />

          <section aria-label="Exercises" className="flex flex-col">
            {filled.map((e) => {
              const delta = vsLastTime(e)
              return (
                <div key={e.exerciseId} className="flex items-start justify-between gap-3 border-b border-line py-3">
                  <div className="min-w-0">
                    <h2 className="type-title-s text-text-hi">{e.name}</h2>
                    {cardioContext(e) ? (
                      e.sets.map((s, i) => {
                        const c = cardioContext(e)!
                        const intensity = formatIntensity(s.durationSec, s.distanceM, c.metric)
                        const text = formatCardioEntry(s, c)
                        // "5.20 km in 28:30 · 5:29 /km"
                        const line = s.distanceM ? text.replace(' · ', ' in ') : text
                        return (
                          <p key={i} className="type-body-s tabular text-text-mid">
                            {line}
                            {intensity ? ` · ${intensity}` : ''}
                          </p>
                        )
                      })
                    ) : (
                      <p className="type-body-s tabular text-text-mid">{e.sets.map((s) => formatValues(s, e.kind)).join(', ')}</p>
                    )}
                  </div>
                  {delta ? <span className={`type-label shrink-0 ${delta.gain ? 'text-text-hi' : 'text-text-mid'}`}>{delta.text}</span> : null}
                </div>
              )
            })}
          </section>
        </>
      )}

      {sets > 0 ? (
        readOnly ? (
          <div className="flex flex-col gap-3">
            {draft.title.trim() ? <p className="type-title-m text-text-hi">{draft.title}</p> : null}
            {draft.note.trim() ? (
              <div>
                <p className="type-label text-text-mid">NOTE</p>
                <p className="type-body-m text-text-hi">{draft.note}</p>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <TextField
              label="Title (optional)"
              placeholder={auto}
              maxLength={40}
              enterKeyHint="done"
              autoComplete="off"
              hint={`Leave empty to use ${auto}`}
              value={draft.title}
              onKeyDown={closeKeyboardOnEnter}
              onChange={(e) => updateDraft((d) => ({ ...d, title: e.target.value }))}
            />
            <TextField
              label="Note (optional)"
              placeholder="How did it feel?"
              maxLength={200}
              enterKeyHint="done"
              value={draft.note}
              onKeyDown={closeKeyboardOnEnter}
              onChange={(e) => updateDraft((d) => ({ ...d, note: e.target.value }))}
            />
          </div>
        )
      ) : null}

      <div className="action-bar flex flex-col gap-3">
        {outcome.kind === 'pending' ? (
          <>
            <p className="type-body-m text-text-mid" role="status">
              Saved on this phone. It uploads when you're back online.
            </p>
            <Button variant="primary" size="l" className="w-full" onClick={() => goToday(outcome.id)}>
              DONE
            </Button>
          </>
        ) : outcome.kind === 'unstored' ? (
          <>
            <p className="type-body-m text-text-mid" role="alert">
              Can't save on this phone. Stay online and try again.
            </p>
            <Button variant="primary" size="l" className="w-full" loading={saving} onClick={() => void save()}>
              TRY AGAIN
            </Button>
            <ArmedButton label="DISCARD" armedLabel="TAP AGAIN TO DISCARD" onConfirm={discard} />
          </>
        ) : outcome.kind === 'rejected' ? (
          <>
            <p className="type-body-m text-text-mid" role="alert">
              {outcome.error === 'week_locked'
                ? 'Its week closed too long ago to upload it.'
                : `Couldn't save this workout (${outcome.error}). It stays on this phone.`}
            </p>
            {outcome.error === 'week_locked' ? null : (
              <Button variant="primary" size="l" className="w-full" loading={saving} onClick={() => void retry(outcome.id)}>
                TRY AGAIN
              </Button>
            )}
            <ArmedButton label="DISCARD" armedLabel="TAP AGAIN TO DISCARD" onConfirm={discard} />
          </>
        ) : sets === 0 ? (
          <>
            <ArmedButton label="DISCARD WORKOUT" armedLabel="TAP AGAIN TO DISCARD" variant="secondary" size="l" className="w-full" onConfirm={discard} />
            <Button variant="ghost" size="m" onClick={back}>
              KEEP GOING
            </Button>
          </>
        ) : tooLate ? (
          <ArmedButton label="DISCARD WORKOUT" armedLabel="TAP AGAIN TO DISCARD" variant="secondary" size="l" className="w-full" onConfirm={discard} />
        ) : (
          <>
            <Button variant="primary" size="l" className="w-full" loading={saving && outcome.kind === 'idle'} onClick={() => void save()}>
              <MorphLabel active={outcome.kind === 'saved'} idle="SAVE WORKOUT" done="SAVED" />
            </Button>
            {closed ? <ArmedButton label="DISCARD WORKOUT" armedLabel="TAP AGAIN TO DISCARD" onConfirm={discard} /> : null}
          </>
        )}
      </div>
    </main>
  )
}
