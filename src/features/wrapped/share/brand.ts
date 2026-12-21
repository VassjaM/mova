import { BRAND_BAND, HEIGHT, PAD, SCALE, typeStyle, type Palette } from './kit'

/** Bottom band on every share image: "MOVA" and "WRAPPED <year>" (spec 09 §6.7). The year comes from the data. */
export function drawBrand(ctx: CanvasRenderingContext2D, year: number, palette: Palette, preview = false): void {
  const mark = typeStyle('type-display-s')
  const label = typeStyle('type-label')
  const baseline = HEIGHT - BRAND_BAND / 2 + mark.size * 0.3
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = mark.font
  ctx.fillStyle = palette.hi
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${mark.letterSpacing}px`
  ctx.fillText('MOVA', PAD, baseline)
  const markWidth = ctx.measureText('MOVA').width
  ctx.font = label.font
  ctx.fillStyle = palette.mid
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${label.letterSpacing}px`
  ctx.fillText(`WRAPPED ${year}`, PAD + markWidth + 12 * SCALE, baseline)
  if (preview) {
    // A preview image can never pass for a real Wrapped (spec 09 §6.6)
    ctx.fillStyle = palette.low
    ctx.fillText('PREVIEW', PAD, HEIGHT - BRAND_BAND - 12 * SCALE)
  }
}
