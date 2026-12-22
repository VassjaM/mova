import { useState } from 'react'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { POSES, type BlobPose } from '../blob/mood'
import { LivingStage } from './LivingStage'
import { MoodTable } from './MoodTable'
import { PlayStage } from './PlayStage'
import { Caption, Note, Section } from './Section'

const NAMES = ['anna', 'ben', 'carla', 'dmitri', 'eva', 'felix', 'gina', 'hugo']

// The sizes of spec 16: 24 = xs, 40 = m (crew row), 56 = l, 64 = hero (Today), 96 = xl
const SIZES = [
  { size: 'xs', px: 24 },
  { size: 'm', px: 40 },
  { size: 'l', px: 56 },
  { size: 'hero', px: 64 },
  { size: 'xl', px: 96 },
] as const

const POSE_INFO: Record<BlobPose, { label: string; note: string }> = {
  idle: { label: 'idle', note: "The seed's own eyes. Default and every unclear case." },
  happy: { label: 'happy', note: 'Flat arcs riding high, body lifts. Goal met, trained today, cheers.' },
  sleepy: { label: 'sleepy', note: 'Level bars sitting low, body sinks. Own blob only, after a long break.' },
  wink: { label: 'wink', note: 'One eye closed. Crew NEW tag, tap reaction.' },
  wow: { label: 'wow (library: surprised)', note: 'Eyes grow and lift. Record on the summary, press.' },
  glanceUp: { label: 'glanceUp', note: 'Play only: the lower blob looks up at its neighbour. Round eyes shifted up.' },
  glanceDown: { label: 'glanceDown', note: 'Play only: the upper blob looks down. Must not read as sad or sleepy.' },
}

/** Short names for the 8-seed grid, where a cell is only as wide as a 40 px blob. */
const SHORT: Record<BlobPose, string> = { idle: 'idle', happy: 'happy', sleepy: 'sleepy', wink: 'wink', wow: 'wow', glanceUp: 'up', glanceDown: 'down' }

/** One blob with its pixel size under it, so faces can be compared across sizes. */
function Cell({ seed, pose, size, px, animated }: { seed: string; pose: BlobPose; size: (typeof SIZES)[number]['size']; px: number; animated: boolean }) {
  return (
    <figure className="flex flex-col items-center gap-1">
      <Avatar username={seed} size={size} expression={pose} animated={animated} alt={`${seed}, ${pose}`} />
      <figcaption className="type-label-s tabular text-text-low">{px}</figcaption>
    </figure>
  )
}

export function AvatarsSection() {
  const [seed, setSeed] = useState(NAMES[0])
  const [slow, setSlow] = useState(false)

  return (
    <Section id="avatars" title="Avatars">
      <Note>
        Quality gate for spec 16: every pose at five sizes, static (baked into an image) above living (idle loop and
        morph). Check that each face reads calm and friendly, never sad or sleepy by accident. Reduced motion stops the
        living rows by itself.
      </Note>

      <div className="flex flex-col gap-3">
        <Caption>Seed</Caption>
        <div className="flex flex-wrap gap-2">
          {NAMES.map((name) => (
            <Button key={name} size="s" variant={name === seed ? 'primary' : 'secondary'} aria-pressed={name === seed} onClick={() => setSeed(name)}>
              {name}
            </Button>
          ))}
        </div>
        <div>
          <Button size="s" variant={slow ? 'primary' : 'secondary'} aria-pressed={slow} onClick={() => setSlow((v) => !v)}>
            Slow motion {slow ? 'on (x5)' : 'off'}
          </Button>
        </div>
      </div>

      {/* .mo-slow is blobatar's own slow-motion rate (x5): the idle loops and the pose morph both slow down */}
      <div className={slow ? 'mo-slow flex flex-col gap-6' : 'flex flex-col gap-6'}>
        {POSES.map((pose) => (
          <div key={pose} className="flex flex-col gap-2 rounded-l bg-surface-1 p-3">
            <p className="type-title-s text-text-hi">{POSE_INFO[pose].label}</p>
            <p className="type-body-s text-text-mid">{POSE_INFO[pose].note}</p>
            <Caption>Static</Caption>
            <div className="flex flex-wrap items-end gap-3">
              {SIZES.map(({ size, px }) => (
                <Cell key={size} seed={seed} pose={pose} size={size} px={px} animated={false} />
              ))}
            </div>
            <Caption>Living</Caption>
            <div className="flex flex-wrap items-end gap-3">
              {SIZES.map(({ size, px }) => (
                <Cell key={size} seed={seed} pose={pose} size={size} px={px} animated />
              ))}
            </div>
          </div>
        ))}
      </div>

      <Caption>Shape and colour stay the seed's in every pose (8 seeds, 40 px, static)</Caption>
      <div className="flex flex-col gap-3">
        {NAMES.map((name) => (
          <div key={name} className="flex flex-col gap-1">
            <p className="type-label-s text-text-mid">{name}</p>
            <div className="flex flex-wrap gap-2">
              {POSES.map((pose) => (
                <figure key={pose} className="flex flex-col items-center gap-1">
                  <Avatar username={name} size="m" expression={pose} alt={`${name}, ${pose}`} />
                  <figcaption className="type-label-s text-text-low">{SHORT[pose]}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Caption>Me ring (chalk) and empty-username fallback</Caption>
      <div className="flex items-center gap-5 p-1">
        <Avatar username="anna" size="l" ring />
        <Avatar size="l" />
      </div>

      <PlayStage />

      <LivingStage />

      <MoodTable />
    </Section>
  )
}
