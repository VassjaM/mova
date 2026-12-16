import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { clamp } from '../animations/gesture'
import { CrewIcon, MeIcon, TodayIcon } from '../components/icons/TabIcons'
import { getProgress, subscribe } from './pagerProgress'
import { useShell } from './ShellContext'
import { TABS, type TabId } from './tabs'

// Pill geometry inside the 60px bar item (spec 02 §5.2)
const PILL_INSET_X = 6
const PILL_INSET_Y = 4

const ICONS: Record<TabId, ReactNode> = {
  today: <TodayIcon />,
  crew: <CrewIcon />,
  me: <MeIcon />,
}

function ItemContent({ id, label }: { id: TabId; label: string }) {
  return (
    <>
      {ICONS[id]}
      <span className="type-label">{label}</span>
    </>
  )
}

/**
 * Navigation links with a live indicator. The bar is rendered twice: the base layer holds the
 * real links in the muted color, the active layer (same items, bright, on a pill background) is
 * clipped to the pill rectangle, so the color flips exactly at the pill's edge (spec 02 §5.4).
 */
export function BottomBar() {
  const { tab, goToTab, scrollToTop } = useShell()
  const itemsRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef<HTMLDivElement>(null)

  // Layout effect: the clip must exist before the first paint, or the whole bar flashes lit
  useLayoutEffect(() => {
    const items = itemsRef.current
    const active = activeRef.current
    if (!items || !active) return
    // Same radius as the buttons, read once from the token
    const radius = getComputedStyle(document.documentElement).getPropertyValue('--radius-m').trim()
    let barWidth = items.clientWidth

    // Written straight to the DOM: no React state per frame (spec 02 §4.8)
    const render = (p: number) => {
      const itemWidth = barWidth / TABS.length
      const pillWidth = itemWidth - PILL_INSET_X * 2
      const left = clamp(p, 0, TABS.length - 1) * itemWidth + PILL_INSET_X
      const right = barWidth - left - pillWidth
      active.style.clipPath = `inset(${PILL_INSET_Y}px ${right}px ${PILL_INSET_Y}px ${left}px round ${radius})`
    }

    const resizeObserver = new ResizeObserver(() => {
      barWidth = items.clientWidth
      render(getProgress())
    })
    resizeObserver.observe(items)
    render(getProgress())
    const unsubscribe = subscribe(render)
    return () => {
      unsubscribe()
      resizeObserver.disconnect()
    }
  }, [])

  const handleClick = (event: MouseEvent<HTMLAnchorElement>, id: TabId) => {
    // Cmd/Ctrl-click and friends keep the browser's link behaviour
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    const byKeyboard = event.detail === 0
    if (id === tab) scrollToTop(id, byKeyboard)
    else goToTab(id, byKeyboard ? 'key' : 'tap')
  }

  return (
    <nav aria-label="Main" className="bottom-bar">
      <div ref={itemsRef} className="bar-items">
        <div className="bar-grid">
          {TABS.map(({ id, path, label }) => (
            <a
              key={id}
              href={path}
              aria-current={id === tab ? 'page' : undefined}
              className="bar-link"
              onClick={(event) => handleClick(event, id)}
            >
              <ItemContent id={id} label={label} />
            </a>
          ))}
        </div>
        <div ref={activeRef} className="bar-grid bar-active" aria-hidden="true">
          {TABS.map(({ id, label }) => (
            <span key={id} className="bar-item">
              <ItemContent id={id} label={label} />
            </span>
          ))}
        </div>
      </div>
    </nav>
  )
}
