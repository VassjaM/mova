import { Avatar } from '../../components/Avatar'
import { crewMood, ownMood, type CrewMoodInput, type Mood, type OwnMoodInput } from '../blob/mood'
import { summaryMood, type SummaryMoodInput } from '../blob/summaryMood'
import { Caption, Note } from './Section'

// Fake inputs only: nothing here reads storage or the network. A Monday, like the Crew fixtures.
const TODAY = '2026-12-21'
const own = (patch: Partial<OwnMoodInput>): OwnMoodInput => ({ ready: true, goal: 3, count: 1, lastDate: '2026-12-19', today: TODAY, awake: false, ...patch })
const row = (patch: Partial<CrewMoodInput>): CrewMoodInput => ({ plain: false, tag: null, goalMet: false, showCounts: true, ...patch })

const OWN: { label: string; detail: string; input: OwnMoodInput }[] = [
  { label: 'Still loading', detail: 'list not ready', input: own({ ready: false, count: 3, lastDate: TODAY }) },
  { label: 'Goal met', detail: '3 of 3', input: own({ count: 3 }) },
  { label: 'Trained today', detail: '1 of 3, workout today', input: own({ lastDate: TODAY }) },
  { label: 'Trained 2 days ago', detail: '1 of 3', input: own({}) },
  { label: 'No goal, trained yesterday', detail: 'goal none', input: own({ goal: null, lastDate: '2026-12-20' }) },
  { label: 'Break of 6 days', detail: '0 this week', input: own({ count: 0, lastDate: '2026-12-15' }) },
  { label: 'Break of 7 days', detail: '0 this week', input: own({ count: 0, lastDate: '2026-12-14' }) },
  { label: 'Break of 7 days, tapped awake', detail: 'awake this session', input: own({ count: 0, lastDate: '2026-12-14', awake: true }) },
  { label: 'Never trained', detail: 'no last date', input: own({ count: 0, lastDate: null }) },
]

const CREW: { label: string; detail: string; input: CrewMoodInput }[] = [
  { label: 'PR', detail: 'tag', input: row({ tag: 'PR' }) },
  { label: 'BACK AT IT', detail: 'tag', input: row({ tag: 'BACK AT IT' }) },
  { label: 'ON FIRE', detail: 'tag', input: row({ tag: 'ON FIRE' }) },
  { label: 'NEW', detail: 'tag', input: row({ tag: 'NEW' }) },
  { label: 'Goal met', detail: 'no tag', input: row({ goalMet: true }) },
  { label: 'NEW and goal met', detail: 'NEW wins', input: row({ tag: 'NEW', goalMet: true }) },
  { label: 'Nothing to say', detail: 'no tag, goal open', input: row({}) },
  { label: 'Taking a break, names only, private', detail: 'plain, even with a tag', input: row({ plain: true, tag: 'PR', goalMet: true }) },
  { label: 'Older week cache', detail: 'counts not shown', input: row({ showCounts: false, tag: 'ON FIRE', goalMet: true }) },
]

const SUMMARY: { label: string; detail: string; input: SummaryMoodInput }[] = [
  { label: 'Normal', detail: '12 sets, no records', input: { closed: false, sets: 12, hasRecords: false } },
  { label: 'With records', detail: '12 sets, records', input: { closed: false, sets: 12, hasRecords: true } },
  { label: 'Week closed', detail: 'no reward motion', input: { closed: true, sets: 12, hasRecords: true } },
  { label: 'No sets', detail: 'no reward motion', input: { closed: false, sets: 0, hasRecords: false } },
]

function MoodRow({ label, detail, mood, extra }: { label: string; detail: string; mood: Mood; extra?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-l bg-surface-1 p-3">
      <Avatar username="anna" size="m" expression={mood} animated />
      <div className="min-w-0 flex-1">
        <p className="type-title-s text-text-hi">{label}</p>
        <p className="type-body-s text-text-low">{detail}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="type-label text-text-hi">{mood}</p>
        {extra ? <p className="type-label-s text-text-low">{extra}</p> : null}
      </div>
    </div>
  )
}

/** The mood rules of spec 16 §5 on fake inputs: the real functions decide, the table only shows the result. */
export function MoodTable() {
  return (
    <>
      <Caption>Mood rules: own blob (Today, Me)</Caption>
      <Note>Today is Mon 21 Dec. First match wins: goal met, trained today, 7+ days and 0 this week, else idle.</Note>
      <div className="flex flex-col gap-2">
        {OWN.map(({ label, detail, input }) => (
          <MoodRow key={label} label={label} detail={detail} mood={ownMood(input)} />
        ))}
      </div>
      <Caption>Mood rules: crew (rows, member sheet)</Caption>
      <Note>Only what the row shows as text. Never sleepy.</Note>
      <div className="flex flex-col gap-2">
        {CREW.map(({ label, detail, input }) => (
          <MoodRow key={label} label={label} detail={detail} mood={crewMood(input)} />
        ))}
      </div>
      <Caption>Mood rules: summary</Caption>
      <div className="flex flex-col gap-2">
        {SUMMARY.map(({ label, detail, input }) => {
          const result = summaryMood(input)
          const extra = [result.cheer ? 'cheer' : null, result.recordBeat ? 'wow beat' : null].filter(Boolean).join(' + ')
          return <MoodRow key={label} label={label} detail={detail} mood={result.face} extra={extra || undefined} />
        })}
      </div>
    </>
  )
}
