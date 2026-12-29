import { useEffect, useState } from 'react'
import { ButtonLink } from '../../components/ButtonLink'
import { Switch } from '../../components/Switch'
import { setTimeScale } from '../../lib/motion'
import { versionLabel } from '../../lib/version'
import { REPO_URL } from './facts'
import { textLink } from './textLink'
import { useOpenMovaPath } from './useOpenMovaPath'

const SLOW = 0.25

/** The end of the page: into the app, to the source, and a slow-motion switch for the animations (spec 20 §6.12). */
export function ShowcaseFooter() {
  const openPath = useOpenMovaPath()
  const [slow, setSlow] = useState(false)

  // The time scale is global: never leave it behind for the app
  useEffect(() => {
    if (!slow) return
    setTimeScale(SLOW)
    return () => setTimeScale(1)
  }, [slow])

  return (
    <footer className="px-safe pb-safe">
      <div className="mt-[var(--section-gap)] flex flex-col gap-2 border-t border-line pt-6 pb-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <ButtonLink to={openPath} size="m">
            Open MOVA
          </ButtonLink>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={textLink}>
            Source on GitHub <span aria-hidden="true">&nbsp;↗</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
        <p className="type-body-s text-text-low">All data on this page is made up. {versionLabel()}</p>
        <div className="max-w-(--action-max)">
          <Switch label="Slow motion" checked={slow} onChange={setSlow} />
        </div>
      </div>
    </footer>
  )
}
