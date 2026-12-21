import { Badge } from './Badge'
import { BigNumber } from './BigNumber'
import { Chart } from './Chart'
import { Intro } from './Intro'
import { Outro } from './Outro'
import { Quote } from './Quote'
import { Ranking } from './Ranking'
import type { LayoutProps } from './types'

/** Picks the layout of a resolved slide. */
export function SlideView(props: LayoutProps) {
  switch (props.slide.layout) {
    case 'intro':
      return <Intro {...props} />
    case 'big-number':
      return <BigNumber {...props} />
    case 'ranking':
      return <Ranking {...props} />
    case 'chart':
      return <Chart {...props} />
    case 'quote':
      return <Quote {...props} />
    case 'badge':
      return <Badge {...props} />
    case 'outro':
      return <Outro {...props} />
  }
}
