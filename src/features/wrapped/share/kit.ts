/**
 * Canvas drawing kit for the share image (spec 09 §6.7). Colours and type are read from the same
 * tokens and type classes the screen uses (probe elements), so there are no literal values here.
 */
import { fitClass, textGlyphs } from '../fit'

export const WIDTH = 1080
export const HEIGHT = 1920
/** The screen type steps are designed for a 390 px phone. */
export const SCALE = WIDTH / 390
/** Side padding, bottom band height (the brand), vertical padding of the content. */
export const PAD = Math.round(24 * SCALE)
export const BRAND_BAND = Math.round(72 * SCALE)

export interface Palette {
  bg: string
  surface: string
  hi: string
  mid: string
  low: string
  accent: string
  bar: string
  barDim: string
  chalk: string
}

export interface TypeStyle {
  font: string
  weight: string
  family: string
  size: number
  lineHeight: number
  letterSpacing: number
  upper: boolean
  color?: string
}

/** Colours as the browser resolves them (plain custom properties only). */
export function readPalette(): Palette {
  // color-mix tokens must be resolved by the engine: a probe turns every token into rgb()
  const resolve = (token: string) => {
    const probe = document.createElement('span')
    probe.style.color = `var(${token})`
    document.body.append(probe)
    const value = getComputedStyle(probe).color
    probe.remove()
    return value
  }
  return {
    bg: resolve('--bg'),
    surface: resolve('--surface-1'),
    hi: resolve('--text-hi'),
    mid: resolve('--text-mid'),
    low: resolve('--text-low'),
    accent: resolve('--accent'),
    bar: resolve('--primary-60'),
    barDim: resolve('--primary-20'),
    chalk: resolve('--primary-text'),
  }
}

/** Compact values of the viewport-stepped display tokens. Mirrors tokens.css (:root, compact tier). */
const COMPACT_TOKENS = { '--fs-display-hero': '9rem', '--fs-display-title': '4rem' } as const

/** Reads a type utility class (e.g. `type-display-m`) off a probe element and scales it up. */
export function typeStyle(className: string): TypeStyle {
  const probe = document.createElement('span')
  probe.className = className
  probe.textContent = 'M'
  // The image is identical on every device: the stepped tokens are read at their compact values
  for (const [name, value] of Object.entries(COMPACT_TOKENS)) probe.style.setProperty(name, value)
  document.body.append(probe)
  const s = getComputedStyle(probe)
  const px = (v: string, fallback: number) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : fallback)
  const size = px(s.fontSize, 16)
  const style: TypeStyle = {
    font: `${s.fontWeight} ${size * SCALE}px ${s.fontFamily}`,
    weight: s.fontWeight,
    family: s.fontFamily,
    size: size * SCALE,
    lineHeight: px(s.lineHeight, size) * SCALE,
    letterSpacing: px(s.letterSpacing, 0) * SCALE,
    upper: s.textTransform === 'uppercase',
  }
  probe.remove()
  return style
}

/** The base class of a fitted display step (the part before the short-viewport twin). */
export function fitStyle(glyphs: number): TypeStyle {
  return typeStyle(fitClass(glyphs).split(' ')[0])
}

export function wrapGlyphs(text: string): number {
  return textGlyphs(text)
}

function apply(ctx: CanvasRenderingContext2D, style: TypeStyle, color: string): void {
  ctx.font = style.font
  ctx.fillStyle = color
  ctx.textBaseline = 'alphabetic'
  // Not every browser knows letterSpacing on canvas; without it the image is simply a bit tighter
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${style.letterSpacing}px`
}

/** Greedy word wrap by measured width. */
export function wrapLines(ctx: CanvasRenderingContext2D, text: string, style: TypeStyle, maxWidth: number): string[] {
  const source = style.upper ? text.toUpperCase() : text
  apply(ctx, style, '#000')
  const lines: string[] = []
  let line = ''
  // Split on plain spaces only: the thin space inside a number keeps it in one piece
  for (const word of source.split(/ +/)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

export interface Cursor {
  y: number
}

export type Align = 'start' | 'center'

/** Draws a wrapped text block at the cursor and moves the cursor below it. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  cursor: Cursor,
  text: string,
  style: TypeStyle,
  color: string,
  align: Align,
  maxWidth = WIDTH - PAD * 2,
): void {
  const lines = wrapLines(ctx, text, style, maxWidth)
  apply(ctx, style, color)
  ctx.textAlign = align === 'center' ? 'center' : 'left'
  const x = align === 'center' ? WIDTH / 2 : PAD
  for (const line of lines) {
    // Baseline sits near the bottom of the line box; 0.8 is the cap-height-ish ratio of both fonts
    cursor.y += style.lineHeight
    ctx.fillText(line, x, cursor.y - (style.lineHeight - style.size) / 2 - style.size * 0.12)
  }
}

/** Height a block of text will take (so a layout can be centred before drawing). */
export function textHeight(ctx: CanvasRenderingContext2D, text: string, style: TypeStyle, maxWidth = WIDTH - PAD * 2): number {
  return wrapLines(ctx, text, style, maxWidth).length * style.lineHeight
}

export function gap(cursor: Cursor, amount: number): void {
  cursor.y += amount * SCALE
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** A line that never wraps: the size steps down until the text fits the canvas width (numbers, years). */
export function drawLine(
  ctx: CanvasRenderingContext2D,
  cursor: Cursor,
  text: string,
  style: TypeStyle,
  color: string,
  align: Align,
  maxWidth = WIDTH - PAD * 2,
): void {
  const shown = style.upper ? text.toUpperCase() : text
  drawText(ctx, cursor, shown, fitToWidth(ctx, shown, style, maxWidth), color, align, Number.MAX_SAFE_INTEGER)
}

/** The style with the size stepped down until `text` fits `maxWidth` on one line. */
export function fitToWidth(ctx: CanvasRenderingContext2D, text: string, style: TypeStyle, maxWidth: number): TypeStyle {
  let fitted = style
  for (let step = 0; step < 24; step++) {
    apply(ctx, fitted, '#000')
    if (ctx.measureText(text).width <= maxWidth) break
    const size = fitted.size * 0.94
    fitted = { ...fitted, size, lineHeight: fitted.lineHeight * 0.94, letterSpacing: fitted.letterSpacing * 0.94, font: `${fitted.weight} ${size}px ${fitted.family}` }
  }
  return fitted
}

/** Cuts a text with an ellipsis so it fits `maxWidth` (the screen truncates long names the same way). */
export function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}…`
}
