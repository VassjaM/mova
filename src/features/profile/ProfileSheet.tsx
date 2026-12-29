import { useState, type FormEvent } from 'react'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { ArmedButton } from '../../components/ArmedButton'
import { LivingBlob } from '../../components/LivingBlob'
import { Button } from '../../components/Button'
import { ButtonLink } from '../../components/ButtonLink'
import { MorphLabel } from '../../components/MorphLabel'
import { Switch } from '../../components/Switch'
import { TextField } from '../../components/TextField'
import { setPref, usePrefs } from '../../lib/prefs'
import { useFlash } from '../../lib/useFlash'
import { supabase } from '../../lib/supabase'
import { authMessage } from '../auth/authErrors'
import { VisibilityToggle } from '../auth/AuthPage'
import { PROFILE_COLUMNS, type Profile } from '../auth/profileCache'
import { useAuth, useSignedIn } from '../auth/useAuth'
import { NEVER_SHARED, SHARED_ITEMS } from '../crew/crew'
import { reloadCrew } from '../crew/useCrew'
import { versionLabel } from '../../lib/version'
import { useDraft } from '../workouts/draft'
import { useOutbox } from '../workouts/outbox'

function LogoutIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" />
      <path d="M16 8l4 4-4 4M20 12H9" />
    </svg>
  )
}

/**
 * Settings sheet (spec 13 §6.4; the `profile` route of spec 05 §9.8): identity, then NAME, CREW, WORKOUT, ACCOUNT
 * and, for the admin, ADMIN. No primary button. Body weight lives in Me → SETUP.
 */
export function ProfileSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId, email, profile } = useSignedIn()
  const { setProfile, logout } = useAuth()

  const [name, setName] = useState(profile.display_name ?? '')
  const [nameError, setNameError] = useState<string>()
  const [savingName, setSavingName] = useState(false)
  const [saved, flashSaved] = useFlash()

  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [passwordError, setPasswordError] = useState<string>()
  const [savingPassword, setSavingPassword] = useState(false)
  const [changed, flashChanged] = useFlash()

  const { openSheet } = useShell()
  const prefs = usePrefs()
  const localDraft = useDraft(userId)
  const queued = useOutbox()
  const hasLocalWork = localDraft !== null || queued.some((i) => i.userId === userId)

  // Sharing switch (spec 08 §4.4): optimistic, flips back when the save fails
  const [pendingShare, setPendingShare] = useState<boolean | null>(null)
  const [shareError, setShareError] = useState<string>()
  const [shareNote, setShareNote] = useState('')
  const sharing = pendingShare ?? profile.show_on_dashboard

  const saveSharing = async (next: boolean) => {
    if (!supabase || pendingShare !== null) return
    setShareError(undefined)
    setPendingShare(next)
    const failed = () => {
      setPendingShare(null)
      setShareError("Couldn't save. Check your connection.")
    }
    if (!navigator.onLine) return failed()
    const { data, error } = await supabase.from('profiles').update({ show_on_dashboard: next }).eq('id', userId).select(PROFILE_COLUMNS).single()
    if (error) return failed()
    setProfile({ ...data, role: data.role === 'admin' ? 'admin' : 'member' } satisfies Profile)
    setPendingShare(null)
    setShareNote(next ? 'Sharing on' : 'Sharing off')
    // The crew cache may hold stats the server now withholds (or lacks some it now sends)
    void reloadCrew(userId)
  }

  const trimmed = name.trim()
  const nameDirty = trimmed !== (profile.display_name ?? '') && trimmed.length >= 1 && trimmed.length <= 40

  const saveName = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || !nameDirty || savingName) return
    setNameError(undefined)
    setSavingName(true)
    const { data, error } = await supabase
      .from('profiles')
      .update({ display_name: trimmed })
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .single()
    setSavingName(false)
    if (error) return setNameError(authMessage(error).text)
    setProfile({ ...data, role: data.role === 'admin' ? 'admin' : 'member' } satisfies Profile)
    setName(trimmed)
    flashSaved()
  }

  const changePassword = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || savingPassword) return
    if (password.length < 8) return setPasswordError('Use at least 8 characters.')
    setPasswordError(undefined)
    setSavingPassword(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSavingPassword(false)
    if (error) return setPasswordError(authMessage(error).text)
    setPassword('')
    flashChanged()
  }

  return (
    <div className="flex flex-col gap-[var(--section-gap)] pb-2">
      <div className="flex flex-col items-center gap-2 text-center">
        <LivingBlob username={profile.username} size="xl" label="Your blob" own />
        <p className="type-label text-text-hi">@{profile.username}</p>
        <p className="type-body-m text-text-mid [overflow-wrap:anywhere]">{email}</p>
      </div>

      {/* NAME: the field's own label is the section heading */}
      <form noValidate onSubmit={(e) => void saveName(e)} className="flex flex-col gap-3">
        <TextField
          label="Name"
          name="display-name"
          autoComplete="nickname"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={nameError}
        />
        <Button type="submit" variant="secondary" size="m" disabled={!nameDirty && !saved} loading={savingName}>
          <MorphLabel active={saved} idle="SAVE" done="SAVED" />
        </Button>
        <span className="sr-only" aria-live="polite">
          {saved ? 'Saved' : ''}
        </span>
      </form>

      <section className="flex flex-col gap-2" aria-labelledby="settings-crew">
        <h3 id="settings-crew" className="type-label text-text-mid">
          CREW
        </h3>
        <Switch label="Share my training with the crew" checked={sharing} onChange={(v) => void saveSharing(v)} />
        <ul className="type-body-s flex flex-col gap-0.5 text-text-mid">
          {SHARED_ITEMS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="type-body-s text-text-low">{NEVER_SHARED}</p>
        <p className="type-body-s text-text-low">If you stop sharing, you also stop seeing the crew's training. Your name and avatar stay visible.</p>
        {shareError ? (
          <p role="alert" className="type-body-s text-danger">
            {shareError}
          </p>
        ) : null}
        <span className="sr-only" aria-live="polite">
          {shareNote}
        </span>
        <Button variant="secondary" size="m" className="w-full" onClick={() => openSheet('member', profile.username, { from: { sheet: 'profile' } })}>
          SEE WHAT THEY SEE ›
        </Button>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="settings-workout">
        <h3 id="settings-workout" className="type-label text-text-mid">
          WORKOUT
        </h3>
        <Switch
          label="Tap to log instead of hold"
          hint="Hold to log stays safer against accidental sets."
          checked={prefs.tapToLog}
          onChange={(v) => setPref('tapToLog', v)}
        />
        <Switch
          label="Times and rest timer"
          hint="Rest timer after each set, workout clock and duration."
          checked={prefs.showTimes}
          onChange={(v) => setPref('showTimes', v)}
        />
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="settings-display">
        <h3 id="settings-display" className="type-label text-text-mid">
          DISPLAY
        </h3>
        <Switch
          label="Animated blobs"
          hint="Blobs breathe, blink, react and play. Off: they keep their faces but stay still."
          checked={prefs.livingBlobs}
          onChange={(v) => setPref('livingBlobs', v)}
        />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="settings-account">
        <h3 id="settings-account" className="type-label text-text-mid">
          ACCOUNT
        </h3>
        <form method="post" action="#" noValidate onSubmit={(e) => void changePassword(e)} className="flex flex-col gap-3">
          {/* Tells Safari which Keychain entry the new password belongs to */}
          <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
          <TextField
            label="New password"
            name="new-password"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            passwordRules="minlength: 8;"
            minLength={8}
            hint="At least 8 characters."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={passwordError}
            trailing={<VisibilityToggle visible={visible} onToggle={() => setVisible((v) => !v)} />}
          />
          <Button type="submit" variant="secondary" size="m" disabled={password.length === 0 && !changed} loading={savingPassword}>
            <MorphLabel active={changed} idle="CHANGE PASSWORD" done="CHANGED" />
          </Button>
          <span className="sr-only" aria-live="polite">
            {changed ? 'Password changed' : ''}
          </span>
        </form>

        <div className="flex flex-col gap-2">
          {hasLocalWork ? (
            <>
              <p className="type-body-s text-text-mid">You have a workout in progress on this phone. Logging out deletes it.</p>
              <ArmedButton
                label="LOG OUT"
                armedLabel="TAP AGAIN: DELETES YOUR WORKOUT"
                variant="secondary"
                size="m"
                className="w-full"
                icon={<LogoutIcon />}
                onConfirm={() => void logout()}
              />
            </>
          ) : (
            <Button variant="secondary" size="m" className="w-full" icon={<LogoutIcon />} onClick={() => void logout()}>
              LOG OUT
            </Button>
          )}
        </div>
      </section>

      {profile.role === 'admin' ? (
        <section className="flex flex-col gap-2" aria-labelledby="settings-admin">
          <h3 id="settings-admin" className="type-label text-text-mid">
            ADMIN
          </h3>
          <Button variant="secondary" size="m" className="w-full" onClick={() => openSheet('invites', undefined, { from: { sheet: 'profile' } })}>
            Invites ›
          </Button>
        </section>
      ) : null}

      {/* The quietest place: found by looking around, never in the way of the settings (spec 20 §6.15) */}
      <section className="flex flex-col gap-2" aria-labelledby="settings-about">
        <h3 id="settings-about" className="type-label text-text-mid">
          ABOUT MOVA
        </h3>
        <ButtonLink to="/showcase" variant="secondary" size="m" className="w-full">
          See the showcase <span aria-hidden="true">&nbsp;›</span>
        </ButtonLink>
        <p className="type-body-s text-text-low">The public page for people outside the crew. Everything there is made up.</p>
      </section>

      {/* Not animated, not interactive (spec 10 §8.2) */}
      <p className="type-body-s text-center text-text-low">{versionLabel()}</p>
    </div>
  )
}
