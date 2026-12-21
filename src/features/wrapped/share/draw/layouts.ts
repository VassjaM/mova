/**
 * One draw function per layout: the slide's final state, no animation (spec 09 §6.7).
 * Each one draws from `cursor.y` downwards; render.ts measures first and centres the block.
 * Never draws the username, avatar, progress or buttons.
 */
import type { ResolvedSlide, ThemeDef } from '../../engine/types'
import {
  PAD,
  SCALE,
  WIDTH,
  drawLine,
  drawText,
  ellipsize,
  fitStyle,
  fitToWidth,
  gap,
  roundRect,
  typeStyle,
  wrapGlyphs,
  type Align,
  type Cursor,
  type Palette,
} from '../kit'

export interface DrawArgs {
  ctx: CanvasRenderingContext2D
  slide: ResolvedSlide
  theme: ThemeDef
  palette: Palette
  cursor: Cursor
}

const alignOf = (theme: ThemeDef): Align => (theme.align === 'center' ? 'center' : 'start')
const goldOr = (slide: ResolvedSlide, p: Palette, normal: string) => (slide.gold ? p.accent : normal)
const titleStyle = (text: string) => typeStyle(text.length > 20 ? 'type-display-s' : 'type-display-m')

/** Title, then subtitle: the standard text block. */
function drawBlock({ ctx, slide, theme, palette, cursor }: DrawArgs): void {
  const align = alignOf(theme)
  drawText(ctx, cursor, slide.title, titleStyle(slide.title), palette.hi, align)
  if (slide.subtitle) {
    gap(cursor, 8)
    drawText(ctx, cursor, slide.subtitle, typeStyle('type-body-l'), palette.mid, align)
  }
}

function drawFootnote({ ctx, slide, theme, palette, cursor }: DrawArgs): void {
  if (!slide.footnote) return
  gap(cursor, 16)
  drawText(ctx, cursor, slide.footnote, typeStyle('type-body-s'), palette.low, alignOf(theme))
}

function intro({ ctx, slide, theme, palette, cursor }: DrawArgs): void {
  const align = alignOf(theme)
  drawText(ctx, cursor, 'WRAPPED', typeStyle('type-label'), palette.mid, align)
  gap(cursor, 16)
  // The last word (the year) gets its own fitted line; no avatar or name
  const at = slide.title.lastIndexOf(' ')
  const prefix = at === -1 ? '' : slide.title.slice(0, at)
  const last = at === -1 ? slide.title : slide.title.slice(at + 1)
  if (prefix) drawText(ctx, cursor, prefix, typeStyle('type-display-m'), palette.hi, align)
  drawLine(ctx, cursor, last, fitStyle(last.length), palette.hi, align)
  if (slide.subtitle) {
    gap(cursor, 24)
    drawText(ctx, cursor, slide.subtitle, typeStyle('type-body-l'), palette.mid, align)
  }
}

function bigNumber(a: DrawArgs): void {
  const { ctx, slide, theme, palette, cursor } = a
  const align = alignOf(theme)
  if (slide.value) {
    drawLine(ctx, cursor, slide.value.text, fitStyle(slide.value.text.length), goldOr(slide, palette, palette.hi), align)
    if (slide.unit) {
      gap(cursor, 12)
      drawText(ctx, cursor, slide.unit, typeStyle('type-label'), palette.mid, align)
    }
    gap(cursor, 32)
  }
  drawBlock(a)
  drawFootnote(a)
}

function ranking(a: DrawArgs): void {
  const { ctx, slide, palette, cursor } = a
  drawBlock(a)
  gap(cursor, 40)
  const name = typeStyle('type-title-s')
  const value = typeStyle('type-display-xs')
  const barH = 8 * SCALE
  const inner = WIDTH - PAD * 2
  const indent = 28 * SCALE
  for (const [i, row] of (slide.rows ?? []).entries()) {
    const top = cursor.y
    ctx.textBaseline = 'alphabetic'
    ctx.font = name.font
    ctx.fillStyle = palette.low
    ctx.textAlign = 'left'
    ctx.fillText(String(i + 1), PAD, top + name.lineHeight)
    ctx.fillStyle = palette.hi
    // The name gets what the value leaves; a longer one is cut with an ellipsis, as on screen
    ctx.font = value.font
    const valueWidth = ctx.measureText(row.valueText).width
    ctx.font = name.font
    ctx.fillText(ellipsize(ctx, row.name, WIDTH - PAD - indent - PAD - valueWidth - 16 * SCALE), PAD + indent, top + name.lineHeight)
    ctx.font = value.font
    ctx.textAlign = 'right'
    ctx.fillText(row.valueText, WIDTH - PAD, top + name.lineHeight)
    const barY = top + name.lineHeight + 12 * SCALE
    // The bar is a quantity: its length is the ratio to the first row
    ctx.fillStyle = palette.bar
    roundRect(ctx, PAD + indent, barY, Math.max((inner - indent) * row.ratio, barH), barH, barH / 2)
    ctx.fill()
    cursor.y = barY + barH + 24 * SCALE
  }
}

function chart(a: DrawArgs): void {
  const { ctx, slide, palette, cursor } = a
  const data = slide.chart
  drawBlock(a)
  if (!data) return
  gap(cursor, 40)
  const height = 160 * SCALE
  const inner = WIDTH - PAD * 2
  const gapW = 4 * SCALE
  const barW = (inner - gapW * (data.values.length - 1)) / data.values.length
  const max = Math.max(...data.values, 1)
  const base = cursor.y + height
  const label = typeStyle('type-label-s')
  ctx.font = label.font
  ctx.textAlign = 'center'
  data.values.forEach((v, i) => {
    const x = PAD + i * (barW + gapW)
    if (v === 0) {
      ctx.fillStyle = palette.barDim
      ctx.fillRect(x, base - 2 * SCALE, barW, 2 * SCALE)
    } else {
      ctx.fillStyle = data.highlight === i ? goldOr(slide, palette, palette.chalk) : palette.bar
      const h = (v / max) * height
      roundRect(ctx, x, base - h, barW, h, 3 * SCALE)
      ctx.fill()
    }
    ctx.font = label.font
    ctx.fillStyle = palette.low
    ctx.fillText(data.labels[i], x + barW / 2, base + 12 * SCALE + label.size)
  })
  cursor.y = base + 12 * SCALE + label.lineHeight
}

function quote(a: DrawArgs): void {
  const { ctx, slide, theme, palette, cursor } = a
  if (slide.hero) {
    drawText(ctx, cursor, slide.hero, fitStyle(wrapGlyphs(slide.hero)), palette.hi, alignOf(theme))
    gap(cursor, 32)
  }
  drawBlock(a)
}

function badge(a: DrawArgs): void {
  const { ctx, slide, theme, palette, cursor } = a
  const size = 160 * SCALE
  const x = alignOf(theme) === 'center' ? (WIDTH - size) / 2 : PAD
  const cx = x + size / 2
  const cy = cursor.y + size / 2
  ctx.lineWidth = 4 * SCALE
  ctx.strokeStyle = goldOr(slide, palette, palette.chalk)
  ctx.beginPath()
  ctx.arc(cx, cy, size / 2 - 2 * SCALE, 0, Math.PI * 2)
  ctx.stroke()
  const text = slide.badge ?? ''
  // The number must fit inside the ring
  const num = fitToWidth(ctx, text, typeStyle(text.length > 4 ? 'type-display-m' : 'type-display-l'), size * 0.7)
  const unit = typeStyle('type-label-s')
  const shift = slide.unit ? unit.lineHeight / 2 : 0
  ctx.textAlign = 'center'
  ctx.font = num.font
  ctx.fillStyle = goldOr(slide, palette, palette.hi)
  ctx.fillText(text, cx, cy + num.size * 0.18 - shift)
  if (slide.unit) {
    ctx.font = unit.font
    ctx.fillStyle = palette.mid
    ctx.fillText(slide.unit, cx, cy + num.size * 0.18 - shift + unit.lineHeight)
  }
  cursor.y += size
  gap(cursor, 32)
  drawBlock(a)
}

function outro({ ctx, slide, theme, palette, cursor }: DrawArgs): void {
  const align = alignOf(theme)
  drawText(ctx, cursor, slide.title, titleStyle(slide.title), palette.hi, align)
  gap(cursor, 32)
  const tiles = slide.tiles ?? []
  const cell = (WIDTH - PAD * 2 - 12 * SCALE) / 2
  const base = typeStyle('type-display-m')
  const num = base
  const label = typeStyle('type-label-s')
  const tileH = 16 * SCALE * 2 + num.lineHeight + label.lineHeight
  tiles.forEach((tile, i) => {
    const x = PAD + (i % 2) * (cell + 12 * SCALE)
    const y = cursor.y + Math.floor(i / 2) * (tileH + 12 * SCALE)
    ctx.fillStyle = palette.surface
    roundRect(ctx, x, y, cell, tileH, 16 * SCALE)
    ctx.fill()
    ctx.textAlign = 'left'
    // Long numbers step down to the tile width instead of running out of it
    const fitted = fitToWidth(ctx, tile.text, base, cell - 32 * SCALE)
    ctx.font = fitted.font
    ctx.fillStyle = palette.hi
    ctx.fillText(tile.text, x + 16 * SCALE, y + 16 * SCALE + num.lineHeight * 0.85)
    ctx.font = label.font
    ctx.fillStyle = palette.mid
    ctx.fillText(tile.label, x + 16 * SCALE, y + 16 * SCALE + num.lineHeight + label.size)
  })
  cursor.y += Math.ceil(tiles.length / 2) * (tileH + 12 * SCALE)
  if (slide.subtitle) {
    gap(cursor, 20)
    drawText(ctx, cursor, slide.subtitle, typeStyle('type-body-l'), palette.mid, align)
  }
}

export const DRAWERS: Record<ResolvedSlide['layout'], (a: DrawArgs) => void> = {
  intro,
  'big-number': bigNumber,
  ranking,
  chart,
  quote,
  badge,
  outro,
}
