/** M7b: how MOVA was built (spec 20 §6.12). The wording is the approved text of §11.5. */
import { AuthorCard } from './AuthorCard'
import { FACTS, REPO_URL } from './facts'
import { ReleaseTimeline } from './ReleaseTimeline'
import { textLink } from './textLink'

const LOOP = [
  { name: 'Spec', text: 'the advisor writes it, with open questions' },
  { name: 'My answers', text: 'I decide every open question and approve' },
  { name: 'Build', text: 'the coder builds it step by step on a branch' },
  { name: 'Review', text: 'the advisor checks the code against the spec, readability, accessibility, security and motion' },
  { name: 'Phone check', text: 'an automated Playwright comparison on 4 phone sizes in 2 browser engines; screens that should not change must match to the pixel' },
  { name: 'iPhone test', text: 'I test it on my iPhone on staging' },
  { name: 'Release', text: 'merged to production with a version number' },
]

/** The files that show the process. */
const PROOF = [
  { label: 'CLAUDE.md', path: 'blob/main/CLAUDE.md' },
  { label: '.claude/agents/advisor.md', path: 'blob/main/.claude/agents/advisor.md' },
  { label: '.claude/agents/coder.md', path: 'blob/main/.claude/agents/coder.md' },
  { label: 'docs/specs/', path: 'tree/main/docs/specs' },
  { label: 'docs/reviews/', path: 'tree/main/docs/reviews' },
]

const { phoneCheck } = FACTS
const NUMBERS = [
  { value: FACTS.specs, label: 'Specs' },
  { value: FACTS.reviews, label: 'Reviews' },
  { value: FACTS.releases.length, label: 'Releases' },
  { value: FACTS.migrations, label: 'Migrations' },
  { value: phoneCheck.routes, label: 'Routes checked' },
  { value: `${phoneCheck.viewports} × ${phoneCheck.engines}`, label: 'Phones × engines' },
]

const PARAGRAPH = 'type-body-m max-w-[var(--measure)] text-text-mid'
const STRONG = 'font-semibold text-text-hi'

export function BuiltStage() {
  return (
    <div className="flex flex-col gap-8">
      <p className={PARAGRAPH}>
        MOVA was built by one person working with AI. I used Claude Code with two agents: an <strong className={STRONG}>advisor</strong> (Claude Opus) that
        researched, wrote every feature spec and reviewed the code against it, and a <strong className={STRONG}>coder</strong> (Claude Sonnet) that implemented
        one build step at a time, each as its own commit.
      </p>
      {/* Two columns of steps; one row with arrows where there is room for seven */}
      <ol aria-label="How a feature gets built" className="grid grid-cols-2 gap-2 expanded:flex expanded:gap-4">
        {LOOP.map((step, i) => (
          <li key={step.name} className="relative flex min-w-0 flex-col gap-1 rounded-m bg-surface-1 p-3 expanded:flex-1">
            <p className="type-label text-text-hi">
              <span className="tabular">{i + 1}</span> {step.name}
            </p>
            <p className="type-body-s text-text-mid first-letter:uppercase">{step.text}</p>
            {i < LOOP.length - 1 ? (
              <span aria-hidden="true" className="type-body-s absolute top-1/2 -right-4 hidden w-4 -translate-y-1/2 text-center text-text-hi expanded:block">
                →
              </span>
            ) : null}
          </li>
        ))}
      </ol>
      <p className={PARAGRAPH}>
        My part: <strong className={STRONG}>product owner, designer, decision maker, reviewer and tester.</strong> I set the goals and the look, answered the
        questions in the specs, approved or rejected each one, reviewed the code and tested the releases on my phone. The specs, reviews and agent instructions are
        all in the repository.
      </p>
      <ul aria-label="Proof in the repository" className="flex flex-wrap gap-x-4">
        {PROOF.map((file) => (
          <li key={file.path} className="min-w-0">
            <a href={`${REPO_URL}/${file.path}`} target="_blank" rel="noopener noreferrer" className={`${textLink} break-all`}>
              {file.label}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
      <ReleaseTimeline />
      <ul aria-label="The repository in numbers" className="grid grid-cols-2 gap-2 @min-[21rem]:grid-cols-3 @min-[45rem]:grid-cols-6">
        {NUMBERS.map((item) => (
          <li key={item.label} className="flex min-w-0 flex-col gap-1 rounded-m bg-surface-1 px-2 py-3">
            <span className="type-display-m tabular text-text-hi">{item.value}</span>
            <span className="type-label-s text-text-low">{item.label}</span>
          </li>
        ))}
      </ul>
      <div className="max-w-[var(--column-max)]">
        <AuthorCard />
      </div>
    </div>
  )
}
