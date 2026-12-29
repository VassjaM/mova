/** M7a: how the app is put together, as six static cards (spec 20 §6.9). */
const CARDS = [
  {
    title: 'Offline-safe',
    text: 'A workout is kept on the phone while you train and sent through an outbox. The save function is idempotent, so a retry never creates a second workout.',
  },
  {
    title: 'Secure by default',
    text: 'Row-level security on every table. Workouts are saved only through one security-definer function that also enforces the Monday–Sunday week lock.',
  },
  {
    title: 'Private crew',
    text: "Friends can't open each other's workout logs. They see totals per week and per training day, muscle groups, cardio and recent records, served by a few database functions. If you don't share, you don't see others' numbers either.",
  },
  {
    title: 'Data-driven Wrapped',
    text: 'A year-in-review story whose slides, conditions and copy live in JSON; a seeded random gives each member their own story, the same on every reload.',
  },
  { title: 'Motion system', text: 'One set of motion tokens, GSAP for choreography, mostly transform and opacity, and a reduced-motion version of every animation.' },
  {
    title: 'Tested like a product',
    text: 'Since version 1.6.0, every release is compared with the one before it on 4 phone sizes in 2 browser engines. A screen that was not meant to change must match to the pixel. Plus SQL smoke tests and unit tests.',
  },
]

export function HoodStage() {
  return (
    <ul className="grid gap-2 @min-[32rem]:grid-cols-2 @min-[45rem]:grid-cols-3">
      {CARDS.map((card) => (
        <li key={card.title} className="flex min-w-0 flex-col gap-2 rounded-l bg-surface-1 p-[var(--card-pad-compact)]">
          <h3 className="type-title-s text-text-hi">{card.title}</h3>
          <p className="type-body-s text-text-mid">{card.text}</p>
        </li>
      ))}
    </ul>
  )
}
