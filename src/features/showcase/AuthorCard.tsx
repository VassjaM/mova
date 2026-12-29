import { buttonClass } from '../../components/buttonClass'
import { AUTHOR } from './author'

const LINKS = [
  { label: 'GitHub', href: AUTHOR.github },
  // Rendered only once a profile is set in author.ts
  ...(AUTHOR.linkedin ? [{ label: 'LinkedIn', href: AUTHOR.linkedin }] : []),
]

/** Who made it (spec 20 §6.12): name, role and the profile buttons. */
export function AuthorCard() {
  return (
    <div className="flex flex-col gap-1 rounded-l bg-surface-1 p-[var(--card-pad)]">
      <p className="type-label text-text-mid">Made by</p>
      <h3 className="type-title-s text-text-hi">{AUTHOR.name}</h3>
      <p className="type-body-s text-text-mid">{AUTHOR.role}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {LINKS.map((link) => (
          <a
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${AUTHOR.name} on ${link.label} (opens in a new tab)`}
            className={buttonClass('secondary', 's')}
          >
            {link.label} <span aria-hidden="true">&nbsp;↗</span>
          </a>
        ))}
      </div>
    </div>
  )
}
