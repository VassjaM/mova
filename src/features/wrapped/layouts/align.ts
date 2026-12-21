import type { ThemeDef } from '../engine/types'

/** Text alignment of the whole slide (theme `align`, spec 09 §4.4). */
export function alignClass(theme: ThemeDef): string {
  return theme.align === 'center' ? 'items-center text-center' : 'items-start text-left'
}
