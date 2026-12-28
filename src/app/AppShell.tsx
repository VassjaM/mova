import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { mountAnnouncer } from '../lib/announce'
import { useLayoutTier, type LayoutTier } from '../lib/layout'
import { prefersReducedMotion } from '../lib/motion'
import { CrewPanel } from '../features/crew/CrewPanel'
import { useAuth } from '../features/auth/useAuth'
import { MePanel } from '../features/me/MePanel'
import { TodayPanel } from '../features/today/TodayPanel'
import { BottomBar } from './BottomBar'
import { Pager } from './Pager'
import { markAppReady } from './splash'
import { SideNav } from './SideNav'
import { ShellContext, type CloseIntent, type NavSource, type ShellInternals } from './ShellContext'
import { SheetHost } from './SheetHost'
import { snapshotActive } from './scrollMemory'
import { matchSheet, SHEETS } from './sheets'
import { isTabId, TABS, tabIndex, type TabId } from './tabs'

const PANELS = { today: <TodayPanel />, crew: <CrewPanel />, me: <MePanel /> }

// Controls that own the arrow keys, so they must not switch tabs
const ARROW_IGNORE_SELECTOR =
  'input, textarea, select, [contenteditable], [role="slider"], [role="spinbutton"], [data-pager-ignore]'

const MAIN_NAV_SELECTOR = 'nav[aria-label="Main"]'

// Both navs are mounted; only the one of the current tier is visible (spec 03 §4.3)
const visibleNav = (tier: LayoutTier) => `nav[data-nav="${tier === 'compact' ? 'bar' : 'side'}"]`

function isInAppSheet(state: unknown): boolean {
  return (state as { sheet?: boolean } | null)?.sheet === true
}

/** Validates the URL: unknown tab -> /today, unknown sheet path -> /:tab (spec 02 §2.1). */
export function AppShell() {
  const { state } = useAuth()
  const isAdmin = state.status === 'signedIn' && state.profile.role === 'admin'
  const params = useParams()
  const tab = params.tab
  const splat = params['*'] ?? ''
  if (!isTabId(tab)) return <Navigate to="/today" replace />
  const sheet = matchSheet(splat)
  if (splat !== '' && !sheet) return <Navigate to={`/${tab}`} replace />
  // Admin-only sheets: members go back to the tab (the data is protected by RLS anyway)
  if (sheet?.def.adminOnly && !isAdmin) return <Navigate to={`/${tab}`} replace />
  return <ShellInner tab={tab} splat={splat} />
}

function ShellInner({ tab, splat }: { tab: TabId; splat: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  const index = tabIndex(tab)
  // First committed view: the launch splash may leave (spec 04)
  useEffect(() => {
    markAppReady()
    // The live region must exist before the first result, or VoiceOver may skip that announcement
    mountAnnouncer()
  }, [])
  const [sheetOpen, setSheetOpen] = useState(false)
  const navSourceRef = useRef<NavSource>('initial')
  const [closeIntent, setCloseIntent] = useState<CloseIntent | null>(null)
  const triggerRef = useRef<Element | null>(null)
  const pendingFocusRef = useRef<'link' | 'heading' | null>(null)
  const closingRef = useRef(false)
  const lastNavHrefRef = useRef<string | null>(null)
  // Safari does not focus buttons on tap, so remember what was pressed last (focus restore)
  const lastPressedRef = useRef<Element | null>(null)

  // Latest values for callbacks that outlive a render (keeps the context value stable)
  const tier = useLayoutTier()
  const latest = useRef({ tab, sheetOpen, splat, tier, state: location.state as unknown })
  useEffect(() => {
    latest.current = { tab, sheetOpen, splat, tier, state: location.state }
  })

  const goToTab = useCallback<ShellInternals['goToTab']>(
    (target, source) => {
      const { tab: current, sheetOpen: locked } = latest.current
      if (locked || target === current) return
      snapshotActive() // before React moves the active panel
      navSourceRef.current = source
      navigate(`/${target}`, { replace: true })
    },
    [navigate],
  )

  const openSheet = useCallback<ShellInternals['openSheet']>(
    (id, param, options) => {
      if (!SHEETS.some((s) => s.id === id)) return
      const { tab: current, splat: currentSplat, state } = latest.current
      // Sheet paths start with their id (see SheetDef.path)
      if (import.meta.env.DEV && matchSheet(`${id}${param ? `/${param}` : ''}`)?.def.id !== id) {
        console.error(`openSheet: path of sheet "${id}" must start with its id`)
      }
      const path = `/${current}/${id}${param ? `/${param}` : ''}${options?.search ?? ''}`
      if (currentSplat !== '') {
        // One level only: replace the entry and keep whether it was opened in-app
        navigate(path, { replace: true, state: isInAppSheet(state) ? { sheet: true, from: options?.from } : null })
        return
      }
      const active = document.activeElement
      triggerRef.current = active && active !== document.body ? active : lastPressedRef.current
      closingRef.current = false
      navigate(path, { state: { sheet: true, from: options?.from } })
    },
    [navigate],
  )

  const closeSheet = useCallback<ShellInternals['closeSheet']>(
    (intent = 'slide') => {
      const { tab: current, splat: currentSplat, state } = latest.current
      // Idempotent: button + Esc, or a second tap during the exit
      if (currentSplat === '' || closingRef.current) return
      closingRef.current = true
      setCloseIntent(intent)
      if (isInAppSheet(state)) navigate(-1)
      else navigate(`/${current}`, { replace: true }) // deep link: no in-app entry below to go back to
    },
    [navigate],
  )

  // Only the active panel is in flow, so "scroll the panel" is "scroll the document"
  const scrollToTop = useCallback<ShellInternals['scrollToTop']>((_target, instant = false) => {
    if (window.scrollY <= 0) return
    window.scrollTo({ top: 0, behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [])

  const clearCloseIntent = useCallback(() => setCloseIntent(null), [])

  const setSheetPresent = useCallback((present: boolean) => {
    setSheetOpen(present)
    if (!present) closingRef.current = false
  }, [])

  const value = useMemo<ShellInternals>(
    () => ({
      tab,
      index,
      goToTab,
      openSheet,
      closeSheet,
      sheetOpen,
      scrollToTop,
      navSourceRef,
      closeIntent,
      clearCloseIntent,
      triggerRef,
      setSheetPresent,
    }),
    [tab, index, goToTab, openSheet, closeSheet, sheetOpen, scrollToTop, closeIntent, clearCloseIntent, setSheetPresent],
  )

  useEffect(() => {
    const record = (event: PointerEvent) => {
      if (event.target instanceof Element) lastPressedRef.current = event.target.closest('a, button, [tabindex]')
    }
    document.addEventListener('pointerdown', record, true)
    return () => document.removeEventListener('pointerdown', record, true)
  }, [])

  // A sheet that comes back during its exit (forward, edge swipe) must be closable again
  useEffect(() => {
    closingRef.current = false
  }, [splat])

  // Document title: the tab, or the open sheet
  const sheet = matchSheet(splat)
  const sheetTitle = sheet ? sheet.def.title(sheet.params) : null
  useEffect(() => {
    document.title = sheetTitle ? `${sheetTitle} · MOVA` : TABS[index].docTitle
  }, [index, sheetTitle])

  // Arrow keys switch tabs, instantly (keyboard actions never animate)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (latest.current.sheetOpen) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest(ARROW_IGNORE_SELECTOR)) return
      const next = tabIndex(latest.current.tab) + (event.key === 'ArrowRight' ? 1 : -1)
      if (next < 0 || next >= TABS.length) return
      pendingFocusRef.current = target?.closest(MAIN_NAV_SELECTOR) ? 'link' : 'heading'
      goToTab(TABS[next].id, 'key')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goToTab])

  // Focus follows an arrow-key switch (runs after the new panel is no longer inert)
  useEffect(() => {
    const pending = pendingFocusRef.current
    pendingFocusRef.current = null
    if (pending === 'link') document.querySelector<HTMLElement>(`${visibleNav(latest.current.tier)} a[href="/${tab}"]`)?.focus()
    else if (pending === 'heading') document.getElementById(`title-${tab}`)?.focus({ preventScroll: true })
  }, [tab])

  // Remember the last focused nav link: a tier change can hide that nav and focus falls to <body>
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target instanceof Element ? event.target : null
      lastNavHrefRef.current = target?.closest('nav[data-nav]') ? target.getAttribute('href') : null
    }
    // Focus moved to another element outside the nav. A null target is not forgotten: that is also
    // how focus is lost when the nav itself gets hidden by a tier change
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget instanceof Element ? event.relatedTarget : null
      if (next && !next.closest('nav[data-nav]')) lastNavHrefRef.current = null
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element && event.target.closest('nav[data-nav]'))) lastNavHrefRef.current = null
    }
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [])

  // Tier change: hand focus over to the same link in the nav that is now visible (spec 03 §12)
  useEffect(() => {
    const href = lastNavHrefRef.current
    const active = document.activeElement
    const lost = !active || active === document.body || active.closest('nav[data-nav]:not(' + visibleNav(tier) + ')')
    if (href && lost) document.querySelector<HTMLElement>(`${visibleNav(tier)} a[href="${href}"]`)?.focus()
  }, [tier])

  return (
    <ShellContext.Provider value={value}>
      <div className="shell">
        <SideNav />
        <Pager panels={PANELS} locked={sheetOpen} />
        <BottomBar />
      </div>
      <SheetHost tab={tab} splat={splat} />
    </ShellContext.Provider>
  )
}
