/**
 * Seeds of the 24 demo blobs on the start page (spec 11 §4.6). All made up, none ever shown as text.
 * Every seed contains a hyphen, which usernames cannot ([a-z0-9_], spec 05 §9.3.1), so a demo blob
 * can never be the avatar of a real member. Picked once, one per 15 degrees of hue and ordered so
 * neighbours differ clearly (a step of 105 degrees around the colour wheel). Keep the list fixed.
 */
export const DEMO_SEEDS = [
  'crew-bo', // hue 0
  'crew-ada', // 113
  'crew-uma', // 222
  'crew-xia', // 320
  'crew-ivy', // 74
  'crew-gus', // 179
  'crew-rae', // 285
  'crew-fay', // 17
  'crew-paz', // 128
  'crew-eve', // 227
  'crew-hal', // 338
  'crew-yui', // 87
  'crew-mia', // 187
  'crew-quin', // 295
  'crew-jo', // 35
  'crew-hugo', // 150
  'crew-cy', // 251
  'crew-kai', // 347
  'crew-jules', // 105
  'crew-wes', // 203
  'crew-eli', // 303
  'crew-vic', // 52
  'crew-dot', // 164
  'crew-oz', // 270
] as const

/** Slices of the list per place (§4.2.1): hero 5, crowd 14, closing 5. */
export const HERO_SEEDS = DEMO_SEEDS.slice(0, 5)
export const CROWD_SEEDS = DEMO_SEEDS.slice(5, 19)
export const CLOSING_SEEDS = DEMO_SEEDS.slice(19, 24)

/**
 * Still poses of the demo blobs (spec 16 Q10, §4.7): some smile, some wink, the rest keep the seed's own eyes.
 * They are baked into the static image, so nothing moves beyond the L7 pop. Decoration only, never data.
 */
export type DemoPose = 'idle' | 'happy' | 'wink'

export const HERO_POSES: readonly DemoPose[] = ['idle', 'happy', 'wink', 'idle', 'happy']

/** Crowd: every 3rd blob smiles, every 5th winks, the rest are idle. */
export const crowdPose = (index: number): DemoPose => ((index + 1) % 5 === 0 ? 'wink' : (index + 1) % 3 === 0 ? 'happy' : 'idle')

/** The closing row stays calm. */
export const CLOSING_POSE: DemoPose = 'idle'
