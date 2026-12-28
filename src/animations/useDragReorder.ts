import { useLayoutEffect, useRef, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { Draggable } from 'gsap/Draggable'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'

// Only the lists that reorder need Draggable: registered here, not in lib/gsap (spec 10 §3.3),
// so it stays out of the entry chunk.
gsap.registerPlugin(Draggable)

interface Options {
  /** The <ul>; also the drag bounds. Rows are its `[data-row]` children, grips are `[data-grip]`. */
  listRef: RefObject<HTMLElement | null>
  /** Edit mode (or busy = false): when false no Draggable exists. */
  enabled: boolean
  /** Row ids joined; a change recreates the Draggables (revertOnUpdate). */
  orderKey: string
  reduced: boolean
  /** Called after the drop has settled and every transform is cleared; only when `to !== from`. */
  onDrop: (from: number, to: number) => void
}

/** Drag to reorder with a grip handle (spec 19 §2.2.4). The ↑ / ↓ buttons stay the alternative. */
export function useDragReorder({ listRef, enabled, orderKey, reduced, onDrop }: Options) {
  // The Draggables outlive many renders (they only rebuild on enabled / orderKey / reduced), so
  // they must call the newest onDrop, never the one from the render that created them.
  const dropRef = useRef(onDrop)
  useLayoutEffect(() => {
    dropRef.current = onDrop
  })

  useGSAP(
    () => {
      const list = listRef.current
      if (!list || !enabled) return
      const rows = [...list.querySelectorAll<HTMLElement>('[data-row]')]
      rows.forEach((row, from) => {
        const grip = row.querySelector<HTMLElement>('[data-grip]')
        if (!grip) return
        let slots: { top: number; height: number }[] = []
        let target = from
        Draggable.create(row, {
          type: 'y',
          trigger: grip,
          bounds: list,
          autoScroll: 1,
          onPress() {
            // measured on press, so rows of mixed height work
            slots = rows.map((r) => ({ top: r.offsetTop, height: r.offsetHeight }))
            target = from
            // F15: the dragged row lifts a little (no scale with reduced motion)
            gsap.to(row, { scale: reduced ? 1 : sequence.focus.rowLift, backgroundColor: 'var(--surface-3)', duration: duration.press, ease: ease.snappy })
            gsap.set(row, { zIndex: 1 })
          },
          onDrag() {
            // Compare the dragged row's leading edge (not its center) with each neighbour's middle:
            // the center can never pass the last row's middle inside the list bounds, so the
            // last slot was unreachable (e.g. two exercises could not swap).
            const top = slots[from].top + this.y
            const bottom = top + slots[from].height
            let next = from
            slots.forEach((slot, i) => {
              if (i === from) return
              const mid = slot.top + slot.height / 2
              if (i < from && top < mid) next = Math.min(next, i)
              if (i > from && bottom > mid) next = Math.max(next, i)
            })
            if (next === target) return
            target = next
            rows.forEach((other, i) => {
              if (i === from) return
              const shift = i >= target && i < from ? slots[from].height : i <= target && i > from ? -slots[from].height : 0
              // overwrite: a quick back-and-forth never leaves two tweens fighting over one row
              gsap.to(other, { y: shift, duration: reduced ? 0 : duration.base, ease: ease.soft, overwrite: 'auto' })
            })
          },
          onRelease() {
            gsap.to(row, { scale: 1, backgroundColor: 'transparent', duration: duration.fast, ease: ease.snappy })
            // Settle into the slot, then clear every transform and commit the order
            const slotY = target === from ? 0 : slots[target].top - slots[from].top + (target > from ? slots[target].height - slots[from].height : 0)
            gsap.to(row, {
              y: slotY,
              duration: reduced ? 0 : duration.fast,
              ease: ease.snappy,
              onComplete: () => {
                // Clear first, then commit in the same task: no frame can paint the old order, and
                // the Draggables rebuilt by the commit start on rows without transforms.
                gsap.set(rows, { clearProps: 'transform,zIndex,backgroundColor' })
                if (target !== from) flushSync(() => dropRef.current(from, target))
              },
            })
          },
        })
      })
    },
    { dependencies: [enabled, orderKey, reduced], scope: listRef, revertOnUpdate: true },
  )
}
