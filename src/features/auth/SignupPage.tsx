import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAuthEntrance, useFieldErrorFeedback, useStepTransition } from '../../animations/authMotion'
import { Button } from '../../components/Button'
import { TextField } from '../../components/TextField'
import { supabase } from '../../lib/supabase'
import { formatCode } from '../invites/inviteLink'
import { authMessage, inviteMessage, isNetworkError, NO_SESSION_TEXT } from './authErrors'
import { AuthHeading, AuthPage, TextLink } from './AuthPage'
import { SignupAccountStep, type AccountErrors } from './SignupAccountStep'
import { SignupIdentityStep, type IdentityErrors } from './SignupIdentityStep'
import { useAuth } from './useAuth'
import { cleanUsername, suggestUsername, USERNAME_PATTERN } from './username'
import { WelcomeView } from './WelcomeView'

type Phase = 'enter' | 'checking' | 'invalid' | 'offline' | 'form' | 'welcome'

interface CheckResult {
  invite: string
  inviter?: string | null
  username?: string | null
}

const CODE_LENGTH = 8

/** Uppercase, only A-Z and 0-9: the same rule as normalize_invite_code in SQL. */
function normalizeCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** /signup (spec 05 §9.3): enter code, check, 2 steps, welcome. */
export default function SignupPage() {
  const { state, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()

  const mainRef = useRef<HTMLElement>(null)
  const stepRef = useRef<HTMLDivElement>(null)
  const [code, setCode] = useState(() => normalizeCode(params.get('invite') ?? ''))
  const [phase, setPhase] = useState<Phase>(code ? 'checking' : 'enter')
  const [invalidText, setInvalidText] = useState('')
  const [inviter, setInviter] = useState<string | null>(null)
  const [codeInput, setCodeInput] = useState(formatCode(code))
  const [codeError, setCodeError] = useState<string>()
  const [codeTick, setCodeTick] = useState(0)
  const [busy, setBusy] = useState(false)

  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [usernameTouched, setUsernameTouched] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [identityErrors, setIdentityErrors] = useState<IdentityErrors>({})
  const [accountErrors, setAccountErrors] = useState<AccountErrors>({})
  const [identityTick, setIdentityTick] = useState(0)
  const [accountTick, setAccountTick] = useState(0)
  // Only true after NEXT in this page's lifetime: a reload on step 2 starts at step 1 (spec 05 §9.3.2)
  const [unlocked, setUnlocked] = useState(false)
  const [justSignedUp, setJustSignedUp] = useState(false)

  const codeRef = useRef<HTMLInputElement>(null)
  const codeGroupRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const usernameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const startedRef = useRef(false)
  const firstViewRef = useRef(true)
  // Set when a failure sends the user back to a field: focus it instead of the headline
  const pendingFocusRef = useRef<'username' | null>(null)
  const resetDoneRef = useRef(false)

  const wantsStep2 = (location.state as { signupStep?: number } | null)?.signupStep === 2
  const desiredStep = unlocked && wantsStep2 ? 2 : 1

  // A reload on step 2 restores history.state but not our fields: drop the stale entry state once,
  // so NEXT does not stack a second step-2 entry on top of it and BACK works
  useEffect(() => {
    if (resetDoneRef.current || !wantsStep2 || unlocked) return
    resetDoneRef.current = true
    navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null })
  }, [wantsStep2, unlocked, navigate, location.pathname, location.search])
  const { shown } = useStepTransition(stepRef, desiredStep)

  useAuthEntrance(mainRef, [phase])
  // A4/A5: shake the code field and fade in its error (spec 05 §11, R05-N9)
  useFieldErrorFeedback(codeGroupRef, codeTick)

  // Focus moves to the new headline after every view change (screen reader announcement)
  useEffect(() => {
    if (firstViewRef.current) {
      firstViewRef.current = false
      return
    }
    if (pendingFocusRef.current === 'username' && shown === 1 && usernameRef.current) {
      pendingFocusRef.current = null
      usernameRef.current.focus({ preventScroll: true })
      return
    }
    mainRef.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [phase, shown])

  const checkCode = async (value: string, wantedUsername?: string): Promise<CheckResult | 'offline'> => {
    if (!supabase) return 'offline'
    const { data, error } = await supabase.rpc('check_signup', { p_code: value, p_username: wantedUsername })
    if (error) {
      if (!isNetworkError(error)) console.error(error)
      return 'offline'
    }
    return data as unknown as CheckResult
  }

  const startCheck = async (value: string) => {
    setPhase('checking')
    const result = await checkCode(value)
    if (result === 'offline') return setPhase('offline')
    if (result.invite !== 'valid') {
      setInvalidText(inviteMessage(result.invite))
      return setPhase('invalid')
    }
    setInviter(result.inviter ?? null)
    setPhase('form')
  }

  // Check the code from the URL once the visitor is signed out (also after logging out of the
  // "already signed in" view). Guarded: StrictMode runs effects twice.
  useEffect(() => {
    if (state.status !== 'signedOut' || startedRef.current) return
    startedRef.current = true
    // One-shot code check (guarded by startedRef); phase is already 'checking' here, the rest is set from the network answer.
    // oxlint-disable-next-line react/set-state-in-effect
    if (code) void startCheck(code)
  }, [state.status, code])

  const chooseAnotherCode = () => {
    setCode('')
    setCodeInput('')
    setCodeError(undefined)
    setPhase('enter')
    navigate('/signup', { replace: true })
  }

  const submitCode = async (event: FormEvent) => {
    event.preventDefault()
    const normalized = normalizeCode(codeInput)
    if (normalized.length !== CODE_LENGTH) {
      setCodeError('The code has 8 characters, for example K7MQ-4XRT.')
      setCodeTick((t) => t + 1)
      codeRef.current?.focus()
      return
    }
    setCodeError(undefined)
    setBusy(true)
    const result = await checkCode(normalized)
    setBusy(false)
    if (result === 'offline') return setPhase('offline')
    setCode(normalized)
    navigate(`/signup?invite=${normalized}`, { replace: true })
    if (result.invite !== 'valid') {
      setInvalidText(inviteMessage(result.invite))
      return setPhase('invalid')
    }
    setInviter(result.inviter ?? null)
    setPhase('form')
  }

  const onName = (value: string) => {
    setName(value)
    // Mirror the name until the user edits the username themselves
    if (!usernameTouched) setUsername(suggestUsername(value))
  }

  const onUsername = (value: string) => {
    setUsernameTouched(true)
    setUsername(cleanUsername(value))
  }

  const identityFail = (errors: IdentityErrors, focus?: HTMLInputElement | null) => {
    setIdentityErrors(errors)
    setIdentityTick((t) => t + 1)
    focus?.focus()
  }

  const goNext = async () => {
    if (busy) return
    const trimmed = name.trim()
    if (trimmed.length < 1 || trimmed.length > 40) return identityFail({ name: 'Enter your name.' }, nameRef.current)
    if (!USERNAME_PATTERN.test(username)) {
      return identityFail({ username: '3–20 characters: a–z, 0–9 and _.' }, usernameRef.current)
    }
    setIdentityErrors({})
    setBusy(true)
    const result = await checkCode(code, username)
    setBusy(false)
    if (result === 'offline') return identityFail({ global: "Can't reach MOVA's server. Check your connection." })
    if (result.invite !== 'valid') {
      setInvalidText(inviteMessage(result.invite))
      return setPhase('invalid')
    }
    if (result.username === 'taken') {
      return identityFail({ username: 'That username is taken. Try another one.' }, usernameRef.current)
    }
    if (result.username === 'invalid') {
      return identityFail({ username: '3–20 characters: a–z, 0–9 and _.' }, usernameRef.current)
    }
    setUnlocked(true)
    // Same URL, new history entry: browser back / edge swipe returns to step 1
    navigate({ pathname: location.pathname, search: location.search }, { state: { signupStep: 2 } })
  }

  const goBack = () => {
    if (wantsStep2) navigate(-1)
  }

  const accountFail = (errors: AccountErrors, focus?: HTMLInputElement | null) => {
    setAccountErrors(errors)
    setAccountTick((t) => t + 1)
    focus?.focus()
  }

  const createAccount = async () => {
    if (busy || !supabase) return
    if (!email.includes('@')) return accountFail({ email: 'Enter your email address.' }, emailRef.current)
    if (password.length < 8) return accountFail({ password: 'Use at least 8 characters.' }, passwordRef.current)

    setAccountErrors({})
    setBusy(true)
    // auth-js emits SIGNED_IN inside signUp(), before it resolves: raise the flag first so the
    // "already signed in" view never flashes
    setJustSignedUp(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { invite_code: code, username, display_name: name.trim() } },
    })
    setBusy(false)

    if (error) {
      setJustSignedUp(false)
      const message = authMessage(error)
      if (message.field === 'username') {
        // Taken in the meantime: back to step 1, keeping email and password
        // No shake here (the user is on another step): the error text and a focused field are enough
        setIdentityErrors({ username: message.text })
        pendingFocusRef.current = 'username'
        goBack()
        return
      }
      if (message.field === 'code') {
        setInvalidText(message.text)
        return setPhase('invalid')
      }
      if (message.field === 'email') return accountFail({ email: message.text, loginLink: message.loginLink }, emailRef.current)
      if (message.field === 'password') return accountFail({ password: message.text }, passwordRef.current)
      return accountFail({ global: message.text })
    }
    if (!data.session) {
      setJustSignedUp(false)
      console.error('signUp returned no session: email confirmation is switched on in Supabase')
      return accountFail({ global: NO_SESSION_TEXT })
    }
    setPhase('welcome')
  }

  const signedInHere = state.status !== 'signedOut' && state.status !== 'unconfigured' && !justSignedUp

  return (
    <AuthPage title="Join" ref={mainRef}>
      {signedInHere ? (
        <AlreadySignedIn onLogout={() => void logout()} />
      ) : phase === 'welcome' ? (
        <WelcomeView
          username={username}
          displayName={name.trim()}
          onContinue={() => navigate('/today', { replace: true })}
        />
      ) : phase === 'checking' ? null : phase === 'form' ? (
        <div ref={stepRef} className="flex flex-1 flex-col gap-[var(--section-gap)] medium:flex-none">
          {shown === 1 ? (
            <SignupIdentityStep
              inviter={inviter}
              name={name}
              username={username}
              errors={identityErrors}
              errorTick={identityTick}
              loading={busy}
              onName={onName}
              onUsername={onUsername}
              onNext={() => void goNext()}
              nameRef={nameRef}
              usernameRef={usernameRef}
            />
          ) : (
            <SignupAccountStep
              username={username}
              email={email}
              password={password}
              errors={accountErrors}
              errorTick={accountTick}
              loading={busy}
              onEmail={setEmail}
              onPassword={setPassword}
              onSubmit={() => void createAccount()}
              onBack={goBack}
              emailRef={emailRef}
              passwordRef={passwordRef}
            />
          )}
        </div>
      ) : phase === 'invalid' ? (
        <>
          <AuthHeading>HMM.</AuthHeading>
          <p data-enter className="type-body-l text-text-hi">
            {invalidText}
          </p>
          <div className="thumb-spacer" />
          <div data-enter className="flex flex-col gap-3">
            <Button variant="secondary" size="l" className="w-full" onClick={chooseAnotherCode}>
              USE ANOTHER CODE
            </Button>
            <TextLink to="/login">Log in</TextLink>
          </div>
        </>
      ) : phase === 'offline' ? (
        <>
          <AuthHeading>OFFLINE.</AuthHeading>
          <p data-enter className="type-body-l text-text-hi">
            Can&apos;t reach MOVA&apos;s server.
          </p>
          <div className="thumb-spacer" />
          <div data-enter>
            <Button
              variant="secondary"
              size="l"
              className="w-full"
              onClick={() => (code ? void startCheck(code) : setPhase('enter'))}
            >
              TRY AGAIN
            </Button>
          </div>
        </>
      ) : (
        <>
          <AuthHeading>JOIN</AuthHeading>
          <div className="thumb-spacer" />
          <form noValidate onSubmit={(e) => void submitCode(e)} className="flex flex-col gap-[var(--stack-gap)]">
            <div data-enter ref={codeGroupRef}>
              <TextField
                ref={codeRef}
                label="Invite code"
                name="invite"
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                maxLength={9}
                enterKeyHint="go"
                placeholder="K7MQ-4XRT"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                error={codeError}
              />
            </div>
            <div data-enter>
              <Button type="submit" size="l" className="w-full" loading={busy}>
                CHECK CODE
              </Button>
            </div>
            <div data-enter>
              <TextLink to="/login">Already have an account? Log in</TextLink>
            </div>
          </form>
        </>
      )}
    </AuthPage>
  )
}

/** /signup while signed in (spec 05 §9.6): never auto-redirects, the invite stays untouched. */
function AlreadySignedIn({ onLogout }: { onLogout: () => void }) {
  const { state } = useAuth()
  const navigate = useNavigate()
  const username = state.status === 'signedIn' ? state.profile.username : null

  return (
    <>
      <AuthHeading>YOU&apos;RE IN.</AuthHeading>
      <p data-enter className="type-body-l text-text-mid">
        You&apos;re logged in{username ? ' as ' : ''}
        {username ? <span className="text-text-hi">@{username}</span> : null}. To use this invite for someone else,
        send them the link. To create a new account, log out first.
      </p>
      <div className="thumb-spacer" />
      <div data-enter className="flex flex-col gap-3">
        <Button size="l" className="w-full" onClick={() => navigate('/today', { replace: true })}>
          GO TO MOVA
        </Button>
        <Button variant="secondary" size="l" className="w-full" onClick={onLogout}>
          LOG OUT
        </Button>
      </div>
    </>
  )
}
