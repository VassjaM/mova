import type { ReactNode } from 'react'
import { LivingBlob } from '../components/LivingBlob'
import { CrewIcon, MeIcon, TodayIcon } from '../components/icons/TabIcons'
import { useSignedIn } from '../features/auth/useAuth'
import { nameOf } from '../features/auth/profileCache'
import { navLinkClick } from './navLinkClick'
import { useShell } from './ShellContext'
import { TABS, type TabId } from './tabs'

const ICONS: Record<TabId, ReactNode> = {
  today: <TodayIcon />,
  crew: <CrewIcon />,
  me: <MeIcon />,
}

/**
 * Rail (medium) and sidebar (expanded) in one markup; CSS switches the density (spec 03 §5.3).
 * Hidden with display: none on compact, so it is out of the Tab order and the accessibility tree.
 * The active pill changes in the same frame as the click: it does not travel (spec 03 §5.5).
 */
export function SideNav() {
  const shell = useShell()
  const { profile } = useSignedIn()
  const name = nameOf(profile)

  return (
    <div className="side-nav-col">
      <nav aria-label="Main" data-nav="side" className="side-nav">
        <p className="side-nav-brand type-display-xs expanded:type-display-s">MOVA</p>
        <div className="side-nav-items">
          {TABS.map(({ id, path, label }) => (
            <a
              key={id}
              href={path}
              aria-current={id === shell.tab ? 'page' : undefined}
              className="side-link"
              onClick={(event) => navLinkClick(event, id, shell)}
            >
              {ICONS[id]}
              <span className="type-label expanded:type-display-s">{label}</span>
            </a>
          ))}
        </div>
        {/* Who is signed in; opens Settings (spec 15 §5.1). Inside the hidden nav on phones, so it never renders or takes focus there.
            data-nav-footer is the CSS hook (and what the phone check ignores). The blob is not a tap target of its own: the button is. */}
        <button type="button" data-nav-footer aria-label={`Settings. Signed in as ${name}`} onClick={() => shell.openSheet('profile')}>
          <LivingBlob username={profile.username} size="s" pauseUnderSheet />
          <span data-nav-footer-text>
            <span className="type-title-s truncate text-text-hi">{name}</span>
            <span className="type-body-s truncate text-text-low">@{profile.username}</span>
          </span>
        </button>
      </nav>
    </div>
  )
}
