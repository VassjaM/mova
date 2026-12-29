/** The chapters of the showcase in page order (spec 20 §6.3). Page, list and rail all read this one list. */
export interface ChapterInfo {
  /** Anchor id of the section. */
  id: string
  /** Short name for the kicker, the chapter list and the rail. */
  title: string
  heading: string
  text?: string
  builtWith?: readonly string[]
  /** 'split': text beside the stage on the expanded tier, above it otherwise. 'full': text above a full-width stage. */
  layout: 'split' | 'full'
}

export const CHAPTERS: readonly ChapterInfo[] = [
  {
    id: 'log',
    title: 'Log a set',
    heading: 'One hold. Done.',
    text: 'Hold the disc to log a set, or turn on Tap to log. A quick tap only shows a hint, so you never log by accident.',
    builtWith: ['GSAP timeline', 'MorphSVG', 'haptics (Android)'],
    layout: 'split',
  },
  {
    id: 'goal',
    title: 'Hit your goal',
    heading: 'Gold is earned.',
    text: 'MOVA has one colour, and it is saved for moments like this. The celebration plays once per goal you reach by training.',
    builtWith: ['SVG ring', 'GSAP timeline', 'SplitText'],
    layout: 'split',
  },
  {
    id: 'crew',
    title: 'Your crew',
    heading: 'Friends, not a leaderboard.',
    text: 'Everyone is measured against their own goal. Now and then two neighbours notice each other. Or start a scene yourself with the buttons.',
    builtWith: ['blobatar', 'GSAP scenes', 'IntersectionObserver', 'security-definer RPCs'],
    layout: 'split',
  },
  {
    id: 'progress',
    title: 'See progress',
    heading: 'Every set counts.',
    text: 'Custom SVG charts, no chart library. Drag across the chart, or use the arrow buttons.',
    layout: 'split',
  },
  {
    id: 'training',
    title: 'Your training',
    heading: 'All of it, at a glance.',
    text: 'A year of made-up training by one person: volume, consistency, muscle groups and records. Pick a week and every view follows. Tap or drag across the bars, or use the arrow buttons.',
    builtWith: ['SVG', 'scaled divs', 'GSAP', 'linked selection'],
    layout: 'full',
  },
  { id: 'app', title: 'The app', heading: 'The app.', text: 'The real app with made-up data. Swipe, or use the arrow buttons.', layout: 'full' },
  { id: 'hood', title: 'Under the hood', heading: 'Built like a product.', layout: 'full' },
  { id: 'built', title: 'How it was built', heading: 'Spec. Build. Review. Ship.', layout: 'full' },
]

/** "01" for the first chapter. */
export const chapterNumber = (index: number): string => String(index + 1).padStart(2, '0')
