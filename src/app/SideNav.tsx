import type { ReactNode } from 'react'
import { CrewIcon, MeIcon, TodayIcon } from '../components/icons/TabIcons'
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
      </nav>
    </div>
  )
}
