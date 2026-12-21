import type { ResolvedSlide, ThemeDef } from '../engine/types'
import { drawBrand } from './brand'
import { DRAWERS } from './draw/layouts'
import { BRAND_BAND, HEIGHT, PAD, SCALE, WIDTH, readPalette } from './kit'

/** Room kept above the brand band for the PREVIEW line. */
const PREVIEW_ROOM = 24 * SCALE

const FONT_WAIT_MS = 2000
const FONTS = ['400 1em "Bebas Neue"', '400 1em "Plus Jakarta Sans Variable"', '600 1em "Plus Jakarta Sans Variable"']

/** Both fonts must be there: a fallback font would put a wrong picture into someone's chat. */
async function fontsReady(): Promise<boolean> {
  const loading = Promise.all(FONTS.map((font) => document.fonts.load(font))).then(() => FONTS.every((font) => document.fonts.check(font)))
  const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), FONT_WAIT_MS))
  return Promise.race([loading, timeout])
}

function newCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  return { canvas, ctx }
}

/** Renders the slide's final state as a 1080 x 1920 PNG (spec 09 §6.7). Rejects if a font is missing. */
export async function renderShareImage(slide: ResolvedSlide, theme: ThemeDef, year: number, preview = false): Promise<Blob> {
  if (!(await fontsReady())) throw new Error('Fonts not available')
  const palette = readPalette()
  const draw = DRAWERS[slide.layout]

  // First pass measures the block so the second can centre it above the brand band
  const probe = newCanvas()
  const measure = { y: 0 }
  draw({ ctx: probe.ctx, slide, theme, palette, cursor: measure })

  const { canvas, ctx } = newCanvas()
  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  // The PREVIEW line takes room too; content taller than the room is scaled down to fit
  const room = HEIGHT - BRAND_BAND - PAD - (preview ? PREVIEW_ROOM : 0)
  const factor = Math.min(1, room / Math.max(measure.y, 1))
  const top = Math.max(PAD, (room - measure.y * factor) / 2)
  ctx.save()
  ctx.translate((WIDTH * (1 - factor)) / 2, top)
  ctx.scale(factor, factor)
  draw({ ctx, slide, theme, palette, cursor: { y: 0 } })
  ctx.restore()
  drawBrand(ctx, year, palette, preview)

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the image'))), 'image/png')
  })
}
