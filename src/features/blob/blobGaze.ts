/**
 * Eye-follow driver (spec 16 §6.4). Its own lazy chunk: loaded only on a device with a fine hover pointer,
 * so phones never download it. The library's `blobatar/gaze` does the work (rAF pursuit, parks when the
 * pointer is still, re-measures on scroll/resize); this file only arms and releases it per blob.
 * The excursion is set only through the inline `--mo-track-travel` on the svg (what `useGaze({ travel })` does),
 * never by a CSS rule on `.mo-eyes`, which would silently win.
 * While a driver is armed, one shared pointermove listener re-measures all of them at a steady rate (spec 15 G2).
 */
import { gaze, type Gaze } from 'blobatar/gaze'
import 'blobatar/gaze.css'
import { duration } from '../../lib/motion'
import { createRemeasureGate } from './remeasure'

interface Driver {
  g: Gaze
  /** Pending stop after a release; cleared when the blob runs again. */
  timer: number | null
}

const drivers = new WeakMap<SVGSVGElement, Driver>()
const armed = new Set<Driver>()

// The library re-measures on scroll, resize and its own size only. A side sheet sliding in, a form being
// centred or a card appearing above a blob moves it without any of those, so the aim would stay off until the
// next scroll. While the pointer moves we re-measure, at most once per duration.slow (spec 15 A6, G2).
const gate = createRemeasureGate(() => armed.forEach((driver) => driver.g.remeasure()), duration.slow * 1000)

function listen(): void {
  window.addEventListener('pointermove', gate.poke, { passive: true })
}
function unlisten(): void {
  window.removeEventListener('pointermove', gate.poke)
  gate.cancel()
}

/** Eyes follow the pointer. Reuses the driver of a blob that was just released, so the eyes never jump back to the centre. */
export function follow(svg: SVGSVGElement, travel: number): void {
  let driver = drivers.get(svg)
  if (driver?.timer != null) window.clearTimeout(driver.timer)
  if (!driver) {
    svg.style.setProperty('--mo-track-travel', `${travel}px`)
    driver = { g: gaze(svg), timer: null }
    drivers.set(svg, driver)
    armed.add(driver)
    if (armed.size === 1) listen()
  }
  driver.timer = null
  driver.g.lookAt('pointer')
}

/** Stops at once: unmount, switch off, reduced motion. */
export function drop(svg: SVGSVGElement): void {
  const driver = drivers.get(svg)
  if (!driver) return
  if (driver.timer != null) window.clearTimeout(driver.timer)
  driver.g.stop()
  svg.style.removeProperty('--mo-track-travel')
  drivers.delete(svg)
  armed.delete(driver)
  if (armed.size === 0) unlisten()
}

/** The blob paused: the eyes glide home, then the driver stops after `afterMs` (the glide time). */
export function release(svg: SVGSVGElement, afterMs: number): void {
  const driver = drivers.get(svg)
  if (!driver) return
  driver.g.lookAt(null)
  if (driver.timer != null) window.clearTimeout(driver.timer)
  driver.timer = window.setTimeout(() => drop(svg), afterMs)
}
