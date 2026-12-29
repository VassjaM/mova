import { ButtonLink } from '../../components/ButtonLink'
import { useOpenMovaPath } from './useOpenMovaPath'

export function ShowcaseHeader() {
  const openPath = useOpenMovaPath()

  return (
    <header className="px-safe pt-safe expanded:hidden">
      <div className="flex min-h-12 items-center justify-between gap-2">
        <p className="type-label text-text-mid">MOVA · Showcase</p>
        <ButtonLink to={openPath} variant="ghost" size="s">
          Open MOVA
        </ButtonLink>
      </div>
    </header>
  )
}
