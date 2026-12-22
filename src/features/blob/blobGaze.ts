/**
 * Eye-follow driver (spec 16 §6.4). Its own lazy chunk: loaded only on a device with a fine hover pointer,
 * so phones never download it. The library's `blobatar/gaze` does the work (rAF pursuit, parks when the
 * pointer is still, re-measures on scroll/resize); this file only arms and releases it per blob.
 * The excursion is set only through the inline `--mo-track-travel` on the svg (what `useGaze({ travel })` does),
 * never by a CSS rule on `.mo-eyes`, which would silently win.
 */
import { gaze, type Gaze } from 'blobatar/gaze'
import 'blobatar/gaze.css'

interface Driver {
  g: Gaze
  /** Pending stop after a release; cleared when the blob runs again. */
  timer: number | null
}

const drivers = new WeakMap<SVGSVGElement, Driver>()

/** Eyes follow the pointer. Reuses the driver of a blob that was just released, so the eyes never jump back to the centre. */
export function follow(svg: SVGSVGElement, travel: number): void {
  let driver = drivers.get(svg)
  if (driver?.timer != null) window.clearTimeout(driver.timer)
  if (!driver) {
    svg.style.setProperty('--mo-track-travel', `${travel}px`)
    driver = { g: gaze(svg), timer: null }
    drivers.set(svg, driver)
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
}

/** The blob paused: the eyes glide home, then the driver stops after `afterMs` (the glide time). */
export function release(svg: SVGSVGElement, afterMs: number): void {
  const driver = drivers.get(svg)
  if (!driver) return
  driver.g.lookAt(null)
  if (driver.timer != null) window.clearTimeout(driver.timer)
  driver.timer = window.setTimeout(() => drop(svg), afterMs)
}
