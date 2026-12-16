/**
 * Central GSAP setup: register every plugin once, then import gsap from here.
 * All GSAP plugins are free since GSAP 3.13.
 */
import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { Draggable } from 'gsap/Draggable'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { Flip } from 'gsap/Flip'
import { InertiaPlugin } from 'gsap/InertiaPlugin'
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin'
import { Observer } from 'gsap/Observer'
import { SplitText } from 'gsap/SplitText'

gsap.registerPlugin(
  useGSAP,
  Draggable,
  DrawSVGPlugin,
  Flip,
  InertiaPlugin,
  MorphSVGPlugin,
  Observer,
  SplitText,
)

export { gsap, useGSAP, Draggable, DrawSVGPlugin, Flip, InertiaPlugin, MorphSVGPlugin, Observer, SplitText }
