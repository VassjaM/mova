import { useRef, type FormEvent, type Ref } from 'react'
import { useFieldErrorFeedback } from '../../animations/authMotion'
import { Button } from '../../components/Button'
import { TextField } from '../../components/TextField'
import { AuthHeading } from './AuthPage'
import { LiveBlobatar } from './LiveBlobatar'
import { cleanUsername } from './username'

export interface IdentityErrors {
  name?: string
  username?: string
  global?: string
}

interface Props {
  inviter: string | null
  name: string
  username: string
  errors: IdentityErrors
  /** Bumped on each failed submit: drives the shake. */
  errorTick: number
  loading: boolean
  onName: (value: string) => void
  onUsername: (value: string) => void
  onNext: () => void
  headingRef?: Ref<HTMLHeadingElement>
  nameRef: Ref<HTMLInputElement>
  usernameRef: Ref<HTMLInputElement>
}

/** Step 1, "Who are you?" (spec 05 §9.3.1). */
export function SignupIdentityStep({
  inviter,
  name,
  username,
  errors,
  errorTick,
  loading,
  onName,
  onUsername,
  onNext,
  headingRef,
  nameRef,
  usernameRef,
}: Props) {
  const fieldsRef = useRef<HTMLDivElement>(null)
  useFieldErrorFeedback(fieldsRef, errorTick)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onNext()
  }

  return (
    <>
      <AuthHeading
        headingRef={headingRef}
        above={
          <p className="type-body-m text-text-mid">
            {inviter ? (
              <>
                <span className="text-text-hi">{inviter}</span> invited you.
              </>
            ) : (
              "You're invited."
            )}
          </p>
        }
      >
        WHO ARE YOU?
      </AuthHeading>

      <div className="thumb-spacer" />

      <form noValidate onSubmit={submit} className="flex flex-col gap-[var(--stack-gap)]">
        <div data-enter>
          <LiveBlobatar username={username} />
        </div>
        <div ref={fieldsRef} data-enter className="flex flex-col gap-[var(--stack-gap)]">
          <TextField
            ref={nameRef}
            label="Name"
            name="given-name"
            autoComplete="given-name"
            autoCapitalize="words"
            maxLength={40}
            enterKeyHint="next"
            hint="Shown to your crew."
            value={name}
            onChange={(e) => onName(e.target.value)}
            error={errors.name}
          />
          <TextField
            ref={usernameRef}
            label="Username"
            name="mova-username"
            prefix="@"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={20}
            enterKeyHint="go"
            hint="Your avatar is made from it. You can't change it later."
            value={username}
            onChange={(e) => onUsername(cleanUsername(e.target.value))}
            error={errors.username}
          />
        </div>
        <div data-enter className="flex flex-col gap-3">
          {errors.global ? (
            <p role="alert" className="type-body-s text-danger">
              {errors.global}
            </p>
          ) : null}
          <Button type="submit" size="l" className="w-full" loading={loading}>
            NEXT
          </Button>
        </div>
      </form>
    </>
  )
}
