import { useState, type FormEvent } from 'react'
import type { TabId } from '../../app/tabs'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { MorphLabel } from '../../components/MorphLabel'
import { TextField } from '../../components/TextField'
import { useFlash } from '../../lib/useFlash'
import { supabase } from '../../lib/supabase'
import { authMessage } from '../auth/authErrors'
import { VisibilityToggle } from '../auth/AuthPage'
import { PROFILE_COLUMNS, type Profile } from '../auth/profileCache'
import { useAuth, useSignedIn } from '../auth/useAuth'

function LogoutIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" />
      <path d="M16 8l4 4-4 4M20 12H9" />
    </svg>
  )
}

/** Profile sheet (spec 05 §9.8): identity, display name, password, log out. No primary button. */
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
        <Avatar username={profile.username} size="xl" animated />
        <p className="type-label text-text-hi">@{profile.username}</p>
        <p className="type-body-m text-text-mid [overflow-wrap:anywhere]">{email}</p>
      </div>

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

      <Button variant="secondary" size="m" className="w-full" icon={<LogoutIcon />} onClick={() => void logout()}>
        LOG OUT
      </Button>
    </div>
  )
}
