/**
 * Central GSAP setup: register the shared plugins once, then import gsap from here.
 * All GSAP plugins are free since GSAP 3.13.
 * Plugins only one feature needs (e.g. Draggable) are registered in that module, so they stay out of the entry chunk.
 * Draggable (OverviewSheet) and MorphSVGPlugin (holdToLog) are registered where used. Observer and InertiaPlugin are unused (spec 10 §3.3 step 1).
 */
import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { Flip } from 'gsap/Flip'
import { SplitText } from 'gsap/SplitText'

gsap.registerPlugin(useGSAP, CustomEase, DrawSVGPlugin, Flip, SplitText)

export { gsap, useGSAP, CustomEase, DrawSVGPlugin, Flip, SplitText }
