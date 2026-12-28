/**
 * MOVA motion tokens (PLAN.md §10.1, spec 01 §7).
 * Durations are in seconds (GSAP). The CSS twins live in tokens.css (--dur-*, ms)
 * and must stay identical – /dev/ui checks them against each other.
 */
import { CustomEase, gsap } from './gsap'

export const duration = {
  press: 0.1, // press-in feedback
  fast: 0.16, // release, small fades, color changes, digit roll
  base: 0.24, // state changes, crossfades
  slow: 0.4, // sheet enter, page transitions
  exit: 0.28, // sheet/page exit (faster than enter)
  emphasis: 0.6, // signature moments
  hold: 0.7, // hold-to-log
  stagger: 0.04, // between items of a group entrance
  spinner: 0.7, // button spinner rotation (own token, so retuning hold never changes it)
  spinnerPulse: 1.2, // reduced-motion spinner pulse
} as const

/**
 * One-off values of signature sequences (spec 01 §9.4). They are deliberately not
 * global duration tokens: nothing else should reuse them.
 */
export const sequence = {
  holdToLog: {
    release: 0.2, // §9.4 B: ring and scale snap back
    labelOut: 0.12, // §9.4 C: "LOG" fades out
    morph: 0.36, // §9.4 C: ring -> check
    pop: 0.18, // §9.4 C: scale up to the pop
    settle: 0.32, // §9.4 C: bouncy settle back to 1
    labelInDelay: 0.08, // §9.4 D: label returns after the reset starts
    tapHint: 1.2, // §9.4 B: helper text stays highlighted
  },
  ring: {
    mountDelay: 0.1, // §8.5: ProgressRing draw on mount
  },
  auth: {
    shake: 0.32, // spec 05 A4: error shake, whole sequence
    copiedHold: 1.6, // spec 05 A8: how long "COPIED" / "SAVED" stays (a timer, tuned together with A8)
    blobDebounce: 0.2, // spec 05 A3: Blobatar waits this long after the last keystroke (seconds)
    revokeArm: 3, // spec 05 §9.9: "TAP AGAIN TO REVOKE" stays armed this long
    enterY: 12, // A1: group entrance travel in px
    enterDelays: [0, 0.05, 0.09, 0.12], // A1: non-uniform delays of the four groups
    stepShift: 24, // A2: sign-up step slide in px
    shakeX: [-6, 6, -4, 4, 0], // A4: keyframe offsets in px after the start at 0
    errorY: 4, // A5: error message travel in px
    blobScale: 0.92, // A3: incoming Blobatar start scale
    welcomeAvatarScale: 0.9, // A6: avatar start scale
    welcomeHeadlineDelay: 0.12, // A6: headline starts this long after the avatar
    welcomeRestDelay: 0.2, // A6: body and button start this long after the headline
    welcomeRestY: 8, // A6: body and button travel in px
    cardY: 8, // A7: new invite card travel in px
  },
  pager: {
    tapOneStep: 0.3, // spec 02 §4.6: bar tap, one panel
    tapTwoSteps: 0.36, // spec 02 §4.6: bar tap, Today <-> Me
    // swipe settle uses duration.base .. duration.slow (spec 02 §4.5)
  },
  focus: {
    switchTap: 0.3, // F4: prev/next button slide (same feel as a bar tap, spec 02 §4.6)
    enterY: 16, // F1: workout screen entrance travel in px
    enterDelays: [0, 0.05, 0.09], // F1: top bar / exercise area / hold+strip
    checkHold: 0.5, // F8: the check stays this long after completion before reset()
    chipScale: 0.9, // F10: new set chip start scale
    restEnterY: 8, // F11: rest row travel in px (times on only)
    goHold: 2, // F13: "GO" stays this long, then the row empties (times on only)
    numberLift: 1.04, // F6: value scale while dragging
    statDelays: [0, 0.06, 0.1, 0.13], // F18: non-uniform count-up delays; 3 tiles use the first three
    headlineDelay: 0.12, // F18: stats start this long after the headline
    rowLift: 1.02, // F15: dragged overview row scale
    savedHold: 0.6, // F20: "SAVED" stays this long before navigating to Today
    newCardY: 12, // F20: new workout card travel in px
    rowY: 8, // F16: added overview row travel in px
    statY: 8, // F18: summary stat tile travel in px
  },
  cardio: {
    prHold: 1.2, // C6: the gold NEW RECORD line stays this long before the quick sheet closes
    prEnterY: 4, // C6: travel of the gold line in px
  },
  browse: {
    shiftX: 12, // V1, V10: view change travel in px (deeper = from the right)
    starFrom: 0.85, // V9: scale the filled star grows from (never from 0)
    arriveY: 8, // A6 (spec 18): a new row in YOURS travels this many px
  },
  progress: {
    ringPulse: 1.12, // G3: goal ring scale at the celebration peak
    goalNumberPop: 1.18, // G3: the count in the ring pops to this scale and back
    goalNumberDelay: 0.06, // G3: the number pops this long after the ring starts
    goalBurstScale: 1.6, // G3: gold light ring end scale
    goalBurstOpacity: 0.6, // G3: gold light ring start opacity (fades to 0)
    goalBurstDuration: 0.9, // G3: gold light ring travel
    goalSparkCount: 7, // G3: sparks flying out radially
    goalSparkOffset: 20, // G3: first spark angle in degrees (none straight up, where the card clips)
    goalSparkFrom: 48, // G3: spark start distance from the ring centre in px
    goalSparkTo: 80, // G3: spark end distance from the ring centre in px
    goalSparkEndScale: 0.5, // G3: spark end scale
    goalSparkDuration: 0.7, // G3: spark flight
    goalLettersDelay: 0.2, // G3: GOAL REACHED starts this long after the ring
    goalLetterStagger: 0.045, // G3: between the letters of GOAL REACHED
    goalLetterScale: 0.9, // G3: letter start scale (with opacity 0)
    prScale: 0.9, // R1, R2: gold chip / NEW PR badge start scale
    recordY: 8, // R2: NEW RECORDS row travel in px
    recordDelays: [0, 0.06, 0.1, 0.13, 0.15], // R2: non-uniform; more rows reuse the last value
    recordsAfter: 0.1, // R2: NEW RECORDS starts this long after the last stat tile starts
    pointFadeAt: 0.7, // C1: points fade in when the line draw is this far (0..1)
    dotScale: 0.9, // K1: trained-day dot start scale
    calendarRowDelays: [0, 0.04, 0.07, 0.09, 0.11, 0.12], // K1: per week row, non-uniform
    bandAfter: 0.06, // K1: a row's goal band starts this long after its dots
    calendarShift: 16, // K2: month switch travel in px
    swipeExit: 0.4, // K3: a committed swipe carries the outgoing grid on to this share of its width
    swipeDamping: 0.3, // K3: drag factor towards a month that does not exist
    blockY: 8, // D1: dashboard block travel in px
    blockDelays: [0, 0.05, 0.09, 0.12, 0.14], // D1: blocks A-E, non-uniform
    barStagger: 0.025, // D1: consistency bars, left to right
    rowStagger: 0.03, // D1: muscle group bars, top to bottom
    barsAfter: 0.08, // D1: bars start this long after their block starts
    rowY: 8, // S4, B3: new list row travel in px
  },
  crew: {
    rowY: 8, // CW1, CW2, CW4: row travel in px
    rowDelays: [0, 0.04, 0.07, 0.09, 0.11, 0.12], // CW1: first six rows, non-uniform; later rows reuse the last value
    totalsAfter: 0.06, // CW1: rows start this long after the totals card
    momentLetterStagger: 0.045, // CW6: between the letters of EVERYONE HIT THEIR GOAL
    momentLetterScale: 0.9, // CW6: letter start scale (with opacity 0)
    recordY: 8, // CW7: record row travel in px
  },
  wrapped: {
    slideShift: 24, // W2: slide travel in px
    inDelay: 0.06, // W2: incoming slide starts after the outgoing one
    textY: 16, // W5 rise: title / subtitle travel in px
    textDelays: [0, 0.08, 0.14], // W5: title, subtitle, footnote (non-uniform)
    charStagger: 0.03, // W5 split, W10: between characters
    wordStagger: 0.05, // W5 wipe: between lines
    countUp: 1.1, // W6: hero number count-up
    valueAfter: 0.12, // W6: number starts after the title starts
    rowDelays: [0, 0.05, 0.09, 0.12, 0.14], // W7: ranking rows (non-uniform)
    rowY: 12, // W7: row travel in px
    barStagger: 0.03, // W7, W8: between bars
    barsAfter: 0.1, // W7, W8: bars start after their rows / the title
    goldAfter: 0.08, // W6-W9: the gold highlight colours in after its mark has landed
    badgeScale: 0.9, // W9: medal start scale (with opacity 0)
    introY: 24, // W10: year characters travel in px
    tileDelays: [0, 0.05, 0.09, 0.12], // W11: outro tiles
    tileY: 8, // W11: outro tile travel in px
    splitY: 8, // W5 split: character travel in px
  },
  landing: {
    enterY: 12, // L1: subline / actions travel in px
    linesAfter: 0.04, // L1: poster lines start after the brand row
    lineDelays: [0, 0.06, 0.1], // L1: the three poster lines (non-uniform)
    restAfter: 0.2, // L1: subline and actions start this long after the entrance starts
    restDelays: [0, 0.05, 0.09], // L1: subline, LOG IN, link row
    revealY: 16, // L3: card travel in px
    revealDelays: [0, 0.05, 0.09, 0.12, 0.14, 0.15], // L3: cards revealed together (non-uniform)
    nudge: 0.15, // L5: first-reveal hint, share of the ring
    demoReset: 1.2, // L5: the check stays this long before the demo resets
    badgeScale: 0.9, // L6: NEW RECORD start scale (with opacity 0)
    goldAfter: 0.08, // L6: gold colours in after the reveal starts
    blobScale: 0.9, // L7: blob start scale (with opacity 0)
    blobsAfter: 0.06, // L7: crowd / closing blobs start this long after their card's reveal starts
    blobDelays: [0, 0.03, 0.05, 0.07, 0.09, 0.11, 0.13, 0.15, 0.17, 0.19, 0.21, 0.23, 0.25, 0.26], // L7 (non-uniform)
  },
  // Crew play scenes (spec 16 §6.3). Moves are on the blob wrapper, in % of the blob's own size, so they read at 24 and 40 px.
  blob: {
    // Tap reactions (BL3-BL7). Moves are on the blob wrapper (`transform` only).
    pressSquash: [1.06, 0.92], // BL3: scaleX, scaleY while pressed
    hopY: -6, // BL4: hop height in px
    hopStretch: [0.97, 1.04], // BL4: scaleX, scaleY at the top of the hop
    cheerHopY: -8, // BL7: a cheer hops a bit higher than a tap
    crewHopY: -4, // BL8: crew blobs hop small when everyone hit their goal
    wiggle: [0, 4, -4, 3, 0], // BL5: rotate keyframes in degrees (first value = start)
    reactHold: 1.2, // s: a reaction face stays this long (BL4, BL5, BL7)
    // BL12: a running blob rests on idle and shows its happy / wink data face as a short moment (random per blob, same for everyone)
    moment: { first: [1, 3], gap: [6, 14], hold: 1.6 }, // s: first after, then every, shown for
    wowHold: 0.6, // s: "wow" before happy on a record (summary, spec 16 section 5.4)
    rapidTaps: 3, // BL5: this many taps ...
    rapidWindow: 1.5, // s: ... within this window = giggle
    cycleReset: 4, // s: the BL4 cycle (happy, wink, happy) starts over after this long without a tap
    cancelMove: 10, // px: pointer travel that cancels a press (BL3c)
    // Performance (spec 16 section 7): living blobs running at once. Start value, tuned on the iPhone, never below 8
    maxRunning: 16,
    // Eye-follow excursion in viewBox units, only for blobs of 56 px and up (spec 16 section 6.4, D2). Set through the driver, never in CSS
    gazeTravel: { l: 2.5, hero: 3, xl: 3 },
    play: {
      firstDelay: [4, 8], // s: random wait before the first scene once two crew blobs run
      gap: [8, 20], // s: random wait between scenes (one scene at a time on the whole screen)
      quietAfterInput: 2, // s: no scene starts this soon after a tap, scroll or swipe (or the crew hop)
      glanceShift: 14, // % of blob height the blob moves towards its vertical neighbour
      glanceTilt: 4, // deg, both heads cock towards each other
      lean: 12, // deg, horizontal neighbours lean towards each other
      leanShift: 8, // % of blob width, horizontal neighbours also step closer
      glanceHold: 1.1, // s: they look at each other
      reactHold: 1.4, // s: the reaction face stays
      popY: -12, // % of blob height: the reacting blob hops up, then settles with bouncy
      answerDelay: 0.3, // s: the second blob answers a wow this much later
      giggleStagger: 0.08, // s: the second blob's giggle starts this much later
      wiggle: [0, 7, -7, 5, -5, 0], // deg: giggle rotate keyframes
      wiggleStep: 0.07, // s per wiggle keyframe
      scenes: { hello: 0.4, wink: 0.2, wow: 0.2, giggle: 0.2 }, // weights
      autoGap: [3, 6], // s: /dev/ui "Auto" only; the real scheduler uses its own longer gaps
    },
  },
  sheet: {
    dismissMin: 0.16, // spec 02 §6.5: fastest drag-dismiss (= duration.fast, own name for the role)
    // dismiss max = duration.exit; snap back = duration.base .. duration.slow
  },
} as const

/** Cubic-bezier control points, identical to the --ease-* vars in tokens.css. */
export const bezier = {
  snappy: '0.23,1,0.32,1', // default: enter, press, release
  soft: '0.65,0,0.35,1', // on-screen morph between two states
  bouncy: '0.34,1.56,0.64,1', // settle with overshoot, never on frequent UI
  drawer: '0.32,0.72,0,1', // sheets, iOS-like
  color: '0.25,0.1,0.25,1', // = CSS `ease`: colour changes (spec 01 §7.2; CSS side: --default-transition-timing-function)
} as const

// Create each named ease once so components can write `ease: 'snappy'`
for (const [name, curve] of Object.entries(bezier)) {
  CustomEase.create(name, curve)
}

export const ease = {
  snappy: 'snappy',
  soft: 'soft',
  bouncy: 'bouncy',
  drawer: 'drawer',
  /** Colour changes, same curve as CSS `ease`. */
  color: 'color',
  /** Progress = time (hold fill, timers). */
  linear: 'none',
} as const

/** Slow-mo for frame-level review in /dev/ui (GSAP only). */
export function setTimeScale(scale: number): void {
  gsap.globalTimeline.timeScale(scale)
}

/** True when the user asked the OS for less motion – every animation needs a reduced fallback. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
