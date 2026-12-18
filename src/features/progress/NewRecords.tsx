import { useRef } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { whenSplashLeaving } from '../../app/splash'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { previousText, recordHeadline, type NewRecord } from './records'

export interface RecordRow {
  exerciseId: string
  name: string
  records: NewRecord[]
}

/**
 * NEW RECORDS on the summary (spec 07 §4.6, R2). The summary is a celebration screen, so several
 * gold badges are allowed here. `full` = normal mode with motion; otherwise opacity only
 * (closed mode and reduced motion).
 */
export function NewRecords({ rows, full, startAfter }: { rows: RecordRow[]; full: boolean; startAfter: number }) {
  const ref = useRef<HTMLElement>(null)
  const reducedMotion = useReducedMotion()
  const withMotion = full && !reducedMotion

  useGSAP(
    () => {
      const root = ref.current
      if (!root || rows.length === 0) return
      const header = root.querySelector('[data-header]')
      const items = root.querySelectorAll('[data-record-row]')
      const badges = root.querySelectorAll('[data-badge]')
      let cancelled = false
      gsap.set([header, ...items], { opacity: 0 })
      void whenSplashLeaving().then(() => {
        if (cancelled) return
        if (!withMotion) {
          // Opacity only, all at once, no stagger and no scale
          gsap.to([header, ...items], { opacity: 1, duration: duration.fast, ease: ease.snappy })
          return
        }
        const { recordY, recordDelays, prScale } = sequence.progress
        gsap.to(header, { opacity: 1, duration: duration.base, delay: startAfter, ease: ease.snappy })
        items.forEach((item, i) => {
          const delay = startAfter + (recordDelays[Math.min(i, recordDelays.length - 1)] ?? 0)
          gsap.fromTo(item, { opacity: 0, y: recordY }, { opacity: 1, y: 0, duration: duration.base, delay, ease: ease.snappy })
          const badge = badges[i]
          if (badge) gsap.fromTo(badge, { opacity: 0, scale: prScale }, { opacity: 1, scale: 1, duration: duration.base, delay, ease: ease.bouncy })
        })
      })
      return () => {
        cancelled = true
      }
    },
    // The section builds once per mount; a refresh that adds rows later just appears
    { dependencies: [rows.length > 0, withMotion], scope: ref },
  )

  if (rows.length === 0) return null
  return (
    <section ref={ref} aria-label="New records" className="flex flex-col">
      <h2 data-header className="type-display-s mb-2 text-text-hi">
        NEW RECORDS
      </h2>
      {rows.map((row) => (
        <div key={row.exerciseId} data-record-row className="flex flex-col gap-1 border-b border-line py-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="type-title-s min-w-0 text-text-hi [overflow-wrap:anywhere]">{row.name}</h3>
            <span data-badge className="type-label-s rounded-xs bg-accent px-2 py-0.5 text-accent-ink">
              NEW PR
            </span>
          </div>
          {row.records.map((record) => {
            const was = previousText(record.type, record.previous)
            return (
              <p key={record.type} className="type-body-m tabular text-accent">
                {recordHeadline(record)}
                {was ? <span className="text-text-low"> {was}</span> : null}
              </p>
            )
          })}
        </div>
      ))}
    </section>
  )
}
