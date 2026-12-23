import { useRef, type Ref } from 'react'
import { useWelcomeMotion } from '../../animations/authMotion'
import { LivingBlob } from '../../components/LivingBlob'
import { Button } from '../../components/Button'

const LONG_NAME = 10

/** Shown right after sign-up (spec 05 §9.4). Never gold: joining is not an achievement. */
export function WelcomeView({
  username,
  displayName,
  onContinue,
  headingRef,
}: {
  username: string
  displayName: string
  onContinue: () => void
  headingRef?: Ref<HTMLHeadingElement>
}) {
  const scopeRef = useRef<HTMLDivElement>(null)
  // BL9: idle until the entrance has landed, then a smile (never tappable: joining is not a game)
  const landed = useWelcomeMotion(scopeRef)
  // A long name would wrap to more than two display lines at 390px (spec 05 §9.4)
  const long = displayName.length > LONG_NAME

  return (
    <div ref={scopeRef} className="flex flex-1 flex-col items-center gap-[var(--section-gap)] text-center medium:flex-none">
      <p className="type-label self-start text-text-mid">MOVA</p>
      <div className="thumb-spacer" />
      <div data-welcome="avatar">
        <LivingBlob username={username} size="xl" mood={landed ? 'happy' : 'idle'} own ring />
      </div>
      <h1
        ref={headingRef}
        data-welcome="headline"
        tabIndex={-1}
        className="type-display-title text-text-hi [overflow-wrap:anywhere] [text-wrap:balance]"
      >
        {long ? 'WELCOME.' : `WELCOME, ${displayName}.`}
      </h1>
      {long ? (
        <p data-welcome="rest" className="type-title-l text-text-hi [overflow-wrap:anywhere]">
          {displayName}
        </p>
      ) : null}
      <p data-welcome="rest" className="type-body-m text-text-mid">
        You&apos;re in. Your crew can see your name and avatar.
      </p>
      <div className="w-full">
        <div data-welcome="rest">
          <Button size="l" className="w-full" onClick={onContinue}>
            LET&apos;S GO
          </Button>
        </div>
      </div>
    </div>
  )
}
