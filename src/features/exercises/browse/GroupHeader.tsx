import { Button } from '../../../components/Button'

interface Props {
  title: string
  count: number
  onBack: () => void
}

/** "‹ GROUPS" + the view heading with its count (spec 13 §6.1.5). The heading takes focus when the view opens. */
export function GroupHeader({ title, count, onBack }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <div className="-mt-1">
        <Button variant="ghost" size="s" onClick={onBack}>
          ‹ GROUPS
        </Button>
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <h2 data-browse-heading tabIndex={-1} className="type-display-s text-text-hi outline-none">
          {title}
        </h2>
        <span className="type-label text-text-low">{count}</span>
      </div>
    </div>
  )
}
