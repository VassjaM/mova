import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useFieldErrorFeedback, useAuthEntrance } from '../../animations/authMotion'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { TextField } from '../../components/TextField'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease } from '../../lib/motion'
import { supabase } from '../../lib/supabase'
import { authMessage } from './authErrors'
import { AuthHeading, AuthPage, TextAction, VisibilityToggle } from './AuthPage'
import { safeNext } from './safeNext'
import { useAuth } from './useAuth'

interface FieldErrors {
  email?: string
  password?: string
  global?: string
}

/** /login (spec 05 §9.2). */
export default function LoginPage() {
  const { state } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const target = safeNext(params.get('next')) ?? '/today'

  const mainRef = useRef<HTMLElement>(null)
  const fieldsRef = useRef<HTMLDivElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [tick, setTick] = useState(0)
  const [loading, setLoading] = useState(false)
  const [forgot, setForgot] = useState(false)
  // True once signInWithPassword succeeded: then this page runs A9 itself instead of the plain redirect
  const [submitted, setSubmitted] = useState(false)
  const noticeRef = useRef<HTMLDivElement>(null)
  const liveNotice = state.status === 'signedOut' ? state.notice : undefined
  const [notice, setNotice] = useState(liveNotice)
  // What is already on screen: only a different notice fades in (A1 covers the one at mount; safe under StrictMode)
  const shownNoticeRef = useRef(notice)
  // Follow the auth state while the form is idle; frozen from LOG IN on, so A9 has no jump (R05-N8, R10-N6)
  if (!loading && !submitted && state.status === 'signedOut' && liveNotice !== notice) setNotice(liveNotice)

  useAuthEntrance(mainRef)
  useFieldErrorFeedback(fieldsRef, tick)

  // Already signed in: leave at once (nothing to show)
  useEffect(() => {
    if (!submitted && state.status === 'signedIn') navigate(target, { replace: true })
  }, [submitted, state.status, navigate, target])

  // A9: fade the page out, then navigate (once the profile is there or has failed, the gate shows why)
  const ready = state.status === 'signedIn' || state.status === 'profileError'
  useGSAP(
    (_context, contextSafe) => {
      if (!submitted || !ready || !mainRef.current) return
      gsap.to(mainRef.current, {
        opacity: 0,
        duration: duration.fast,
        ease: ease.snappy,
        onComplete: contextSafe!(() => navigate(target, { replace: true })),
      })
    },
    { dependencies: [submitted, ready], scope: mainRef },
  )

  // A notice that arrives after mount fades in (A1 covers the mount case); opacity only, so it is the same with reduced motion
  useGSAP(
    () => {
      if (notice === shownNoticeRef.current) return
      shownNoticeRef.current = notice
      if (!notice || !noticeRef.current) return
      gsap.fromTo(
        noticeRef.current,
        { opacity: 0 },
        { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' },
      )
    },
    { dependencies: [notice] },
  )

  const fail = (next: FieldErrors, focus?: HTMLInputElement | null) => {
    setErrors(next)
    setTick((t) => t + 1)
    focus?.focus()
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (loading || !supabase) return
    if (!email.includes('@')) return fail({ email: 'Enter your email address.' }, emailRef.current)
    if (!password) return fail({ password: 'Enter your password.' }, passwordRef.current)

    setErrors({})
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      setLoading(false)
      const message = authMessage(error)
      if (message.field === 'password') fail({ password: message.text }, passwordRef.current)
      else fail({ global: message.text })
      return
    }
    setSubmitted(true) // keep the button loading until the page fades out
  }

  return (
    <AuthPage title="Log in" ref={mainRef}>
      <AuthHeading
        above={
          <>
            {/* Always mounted, so a late notice is announced (a live region inserted with its text is often silent).
                sr-only is absolute: no extra flex gap in the heading stack */}
            <p role="status" className="sr-only">
              {notice === 'sessionEnded' ? 'You were logged out. Log in again.' : ''}
            </p>
            {notice === 'sessionEnded' ? (
              <div ref={noticeRef} aria-hidden="true">
                <Card>
                  <p className="type-body-m text-text-hi">You were logged out. Log in again.</p>
                </Card>
              </div>
            ) : null}
          </>
        }
      >
        LOG IN
      </AuthHeading>

      <div className="thumb-spacer" />

      <form method="post" action="#" noValidate onSubmit={onSubmit} className="flex flex-col gap-[var(--stack-gap)]">
        <div ref={fieldsRef} data-enter className="flex flex-col gap-[var(--stack-gap)]">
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
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <TextField
            ref={passwordRef}
            label="Password"
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            enterKeyHint="go"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            trailing={<VisibilityToggle visible={visible} onToggle={() => setVisible((v) => !v)} />}
          />
        </div>

        <div data-enter className="flex flex-col gap-3">
          {errors.global ? (
            <p role="alert" className="type-body-s text-danger">
              {errors.global}
            </p>
          ) : null}
          <Button type="submit" size="l" className="w-full" loading={loading}>
            LOG IN
          </Button>
        </div>

        <div data-enter className="flex flex-col items-start">
          <TextAction onClick={() => setForgot((f) => !f)}>Forgot your password?</TextAction>
          {forgot ? <p className="type-body-m text-text-mid">Ask the admin to reset it for you.</p> : null}
          <p className="type-body-s mt-3 text-text-low">New here? MOVA is invite-only. Ask a friend for an invite link.</p>
        </div>
      </form>
    </AuthPage>
  )
}
