import { useRef, useState, type FormEvent, type Ref } from 'react'
import { useFieldErrorFeedback } from '../../animations/authMotion'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { TextField } from '../../components/TextField'
import { AuthHeading, TextLink, VisibilityToggle } from './AuthPage'

export interface AccountErrors {
  email?: string
  password?: string
  global?: string
  /** Show the "Log in instead" link under the email error. */
  loginLink?: boolean
}

interface Props {
  username: string
  email: string
  password: string
  errors: AccountErrors
  errorTick: number
  loading: boolean
  onEmail: (value: string) => void
  onPassword: (value: string) => void
  onSubmit: () => void
  onBack: () => void
  headingRef?: Ref<HTMLHeadingElement>
  emailRef: Ref<HTMLInputElement>
  passwordRef: Ref<HTMLInputElement>
}

/**
 * Step 2, "Your account" (spec 05 §9.3.2). Its own <form>, so Safari's Keychain pairs exactly
 * email + new password and does not mistake the username for the account name.
 */
export function SignupAccountStep({
  username,
  email,
  password,
  errors,
  errorTick,
  loading,
  onEmail,
  onPassword,
  onSubmit,
  onBack,
  headingRef,
  emailRef,
  passwordRef,
}: Props) {
  const fieldsRef = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useFieldErrorFeedback(fieldsRef, errorTick)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <>
      <AuthHeading headingRef={headingRef}>YOUR ACCOUNT</AuthHeading>

      <div className="flex items-center gap-3">
        <Avatar username={username} size="s" />
        <span className="type-label text-text-hi">@{username}</span>
      </div>

      <div className="thumb-spacer" />

      <form method="post" action="#" noValidate onSubmit={submit} className="flex flex-col gap-[var(--stack-gap)]">
        <div ref={fieldsRef} className="flex flex-col gap-[var(--stack-gap)]">
          <div className="flex flex-col">
            <TextField
              ref={emailRef}
              label="Email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              value={email}
              onChange={(e) => onEmail(e.target.value)}
              error={errors.email}
            />
            {errors.loginLink ? <TextLink to="/login">Log in instead</TextLink> : null}
          </div>
          <TextField
            ref={passwordRef}
            label="Password"
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            passwordRules="minlength: 8;"
            minLength={8}
            enterKeyHint="go"
            hint="At least 8 characters."
            value={password}
            onChange={(e) => onPassword(e.target.value)}
            error={errors.password}
            trailing={<VisibilityToggle visible={visible} onToggle={() => setVisible((v) => !v)} />}
          />
        </div>
        <div className="flex flex-col gap-3">
          {errors.global ? (
            <p role="alert" className="type-body-s text-danger">
              {errors.global}
            </p>
          ) : null}
          <Button type="submit" size="l" className="w-full" loading={loading}>
            CREATE ACCOUNT
          </Button>
          <Button variant="ghost" size="m" className="w-full" onClick={onBack}>
            BACK
          </Button>
        </div>
      </form>
    </>
  )
}
