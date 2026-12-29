import { useCallback, useEffect, useRef, useState } from 'react'
import type { TabId } from '../../app/tabs'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { LivingBlob } from '../../components/LivingBlob'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { SheetBack } from '../../components/SheetBack'
import { useSheetOrigin } from '../../components/sheetOrigin'
import { TextField } from '../../components/TextField'
import { Flip, gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { supabase } from '../../lib/supabase'
import { authMessage } from '../auth/authErrors'
import { formatCode, isProductionHost, PRODUCTION_HOST } from './inviteLink'
import { InviteCard } from './InviteCard'
import { isClearable, shortDate, statusOf, type InviteRow } from './inviteStatus'

// Two FKs point to profiles, so the embed needs the FK name (spec 05 §8.1)
const INVITE_COLUMNS =
  'code, note, created_at, expires_at, used_at, revoked_at, used_by:profiles!invites_used_by_fkey(username, display_name)'

type Load = 'loading' | 'error' | 'ready'

/** Invites sheet for the admin (spec 05 §9.9). The server (RLS) decides who may do what. */
export function InvitesSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const reduced = useReducedMotion()
  const origin = useSheetOrigin()
  const [invites, setInvites] = useState<InviteRow[]>([])
  const [load, setLoad] = useState<Load>('loading')
  const [note, setNote] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string>()
  const [showHistory, setShowHistory] = useState(false)
  const [revoking, setRevoking] = useState<string | null>(null)
  const [revokeError, setRevokeError] = useState<{ code: string; text: string } | null>(null)
  const [clearing, setClearing] = useState(false)
  // The error sits under the block the failed action came from
  const [clearError, setClearError] = useState<{ section: 'used' | 'history'; text: string }>()

  const listRef = useRef<HTMLDivElement>(null)
  const flipState = useRef<Flip.FlipState | null>(null)
  const enteringCode = useRef<string | null>(null)

  const fetchInvites = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase
      .from('invites')
      .select(INVITE_COLUMNS)
      .order('created_at', { ascending: false })
    if (error) {
      console.error(error)
      setLoad('error')
      return
    }
    setInvites(data as unknown as InviteRow[])
    setLoad('ready')
  }, [])

  useEffect(() => {
    // Loads from the network (or a lazy chunk) and sets state from the answer: the effect syncs with an external system.
    // oxlint-disable-next-line react/set-state-in-effect
    void fetchInvites()
  }, [fetchInvites])

  const captureFlip = () => {
    const cards = listRef.current?.querySelectorAll('[data-flip-id]')
    flipState.current = cards && cards.length > 0 ? Flip.getState(cards) : null
  }

  // A7: after the list changed, the cards below glide to their new place; a new card fades in
  useGSAP(
    () => {
      const state = flipState.current
      const entering = enteringCode.current
      flipState.current = null
      enteringCode.current = null
      const list = listRef.current
      if (!list) return
      const fresh = entering ? list.querySelector<HTMLElement>(`[data-flip-id="open-${entering}"]`) : null

      if (reduced) {
        if (fresh) gsap.fromTo(fresh, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
        return
      }
      if (state) {
        Flip.from(state, {
          targets: list.querySelectorAll('[data-flip-id]'),
          duration: duration.base,
          ease: ease.snappy,
          onEnter: (elements) =>
            gsap.fromTo(
              elements,
              { opacity: 0, y: sequence.auth.cardY },
              { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy },
            ),
        })
      } else if (fresh) {
        gsap.fromTo(
          fresh,
          { opacity: 0, y: sequence.auth.cardY },
          { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy },
        )
      }
    },
    { dependencies: [invites], scope: listRef },
  )

  const create = async () => {
    if (!supabase || creating) return
    setCreating(true)
    setCreateError(undefined)
    const insert = () =>
      supabase!
        .from('invites')
        .insert({ note: note.trim() || null })
        .select(INVITE_COLUMNS)
        .single()
    let { data, error } = await insert()
    // A primary-key clash on the random code is practically impossible; one retry is enough
    if (error?.code === '23505') ({ data, error } = await insert())
    setCreating(false)
    if (error || !data) return setCreateError(authMessage(error).text)
    const row = data as unknown as InviteRow
    captureFlip()
    enteringCode.current = row.code
    setInvites((current) => [row, ...current])
    setNote('')
  }

  const revoke = (code: string) => {
    if (!supabase || revoking) return
    const card = listRef.current?.querySelector<HTMLElement>(`[data-flip-id="open-${code}"]`)
    setRevoking(code)
    setRevokeError(null)
    void (async () => {
      const { data, error } = await supabase
        .from('invites')
        .update({ revoked_at: new Date().toISOString() })
        .eq('code', code)
        .select(INVITE_COLUMNS)
        .maybeSingle()
      if (error) {
        console.error(error)
        setRevoking(null)
        setRevokeError({ code, text: "Couldn't revoke. Try again." })
        return
      }
      if (!data) {
        // Used or revoked in the meantime: show the truth
        setRevoking(null)
        void fetchInvites()
        return
      }
      const apply = () => {
        setRevoking(null)
        captureFlip()
        setInvites((current) => current.map((invite) => (invite.code === code ? (data as unknown as InviteRow) : invite)))
      }
      // The card fades out first, then the rest glides up (A7)
      if (card) gsap.to(card, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: apply })
      else apply()
    })()
  }

  // Removes finished invites (spec 09 §22.4). The server decides; fewer rows back than asked = show the truth
  const clear = (section: 'used' | 'history', codes: string[], headings: string[]) => {
    if (!supabase || clearing || codes.length === 0) return
    setClearing(true)
    setClearError(undefined)
    void (async () => {
      const { data, error } = await supabase!.from('invites').delete().in('code', codes).select('code')
      if (error) {
        console.error(error)
        setClearing(false)
        setClearError({ section, text: "Couldn't remove. Try again." })
        return
      }
      const removed = new Set((data ?? []).map((row) => row.code))
      const apply = () => {
        setClearing(false)
        captureFlip()
        setInvites((current) => current.filter((invite) => !removed.has(invite.code)))
        if (removed.size < codes.length) void fetchInvites()
      }
      // I2: the leaving rows (and a heading whose section empties) fade together, then the list closes up
      const list = listRef.current
      const ids = [...removed].flatMap((code) => [`used-${code}`, `history-${code}`]).concat(removed.size === codes.length ? headings : [])
      const leaving = list ? ids.flatMap((id) => [...list.querySelectorAll<HTMLElement>(`[data-flip-id="${id}"]`)]) : []
      if (leaving.length > 0) gsap.to(leaving, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: apply })
      else apply()
    })()
  }

  const open = invites.filter((invite) => statusOf(invite) === 'open')
  const used = invites.filter((invite) => statusOf(invite) === 'used')
  const history = invites.filter((invite) => {
    const status = statusOf(invite)
    return status === 'revoked' || status === 'expired'
  })

  const deletedAccounts = used.filter((invite) => isClearable(invite))
  const clearableHistory = history.filter((invite) => isClearable(invite))

  return (
    <div className="flex flex-col gap-[var(--section-gap)] pb-2">
      <SheetBack origin={origin} />
      {!isProductionHost() ? (
        <p className="type-body-s text-text-low">
          Links from this environment only work for you. Share from {PRODUCTION_HOST}.
        </p>
      ) : null}

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void create()
        }}
        className="flex flex-col gap-3"
      >
        <TextField
          label="Note (optional)"
          name="invite-note"
          autoComplete="off"
          maxLength={40}
          placeholder="For Max"
          enterKeyHint="go"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={createError}
        />
        <Button type="submit" size="l" className="w-full" loading={creating}>
          CREATE INVITE
        </Button>
        <p className="type-body-s text-text-low">Single use. Expires after 14 days.</p>
      </form>

      {load === 'loading' ? (
        <div className="flex flex-col gap-[var(--stack-gap)]" aria-hidden="true">
          <div className="h-32 rounded-l bg-surface-2" />
          <div className="h-32 rounded-l bg-surface-2" />
        </div>
      ) : load === 'error' ? (
        <div className="flex flex-col items-start gap-3">
          <p className="type-body-m text-text-mid">Couldn&apos;t load invites.</p>
          <Button
            variant="secondary"
            size="m"
            onClick={() => {
              setLoad('loading')
              void fetchInvites()
            }}
          >
            TRY AGAIN
          </Button>
        </div>
      ) : invites.length === 0 ? (
        <p className="type-body-m text-text-mid">No invites yet. Create one and share the link.</p>
      ) : (
        <div ref={listRef} className="flex flex-col gap-[var(--section-gap)]">
          {open.length > 0 ? (
            <section className="flex flex-col gap-[var(--stack-gap)]" aria-label="Open invites">
              <h3 data-flip-id="h-open" className="type-label text-text-mid">
                OPEN · {open.length}
              </h3>
              {open.map((invite) => (
                <InviteCard
                  key={invite.code}
                  invite={invite}
                  onRevoke={revoke}
                  revoking={revoking === invite.code}
                  revokeError={revokeError?.code === invite.code ? revokeError.text : undefined}
                />
              ))}
            </section>
          ) : null}

          {used.length > 0 ? (
            <section className="flex flex-col gap-[var(--stack-gap)]" aria-label="Used invites">
              <h3 data-flip-id="h-used" className="type-label text-text-mid">
                USED
              </h3>
              {used.map((invite) => (
                <div key={invite.code} data-flip-id={`used-${invite.code}`} className="flex items-center gap-3">
                  {invite.used_by ? <LivingBlob username={invite.used_by.username} size="xs" /> : null}
                  <div className="min-w-0 flex-1">
                    <p className="type-title-s truncate text-text-hi">
                      {invite.used_by ? invite.used_by.display_name || invite.used_by.username : 'Deleted account'}
                    </p>
                    {invite.used_by && invite.used_at ? (
                      <p className="type-body-s text-text-low">
                        @{invite.used_by.username} · joined {shortDate(invite.used_at)}
                      </p>
                    ) : (
                      <p className="type-body-s text-text-low">
                        {formatCode(invite.code)}
                        {invite.used_at ? ` · joined ${shortDate(invite.used_at)}` : ''}
                      </p>
                    )}
                  </div>
                  {isClearable(invite) ? (
                    <ArmedButton
                      variant="ghost"
                      label="REMOVE"
                      armedLabel="TAP AGAIN TO REMOVE"
                      ariaLabel={`Remove invite ${formatCode(invite.code)} of a deleted account`}
                      disabled={clearing}
                      onConfirm={() => clear('used', [invite.code], deletedAccounts.length === used.length ? ['h-used'] : [])}
                    />
                  ) : null}
                </div>
              ))}
              {deletedAccounts.length >= 2 ? (
                <div data-flip-id="used-clear-all">
                  <ArmedButton
                    variant="ghost"
                    label={`REMOVE ALL DELETED ACCOUNTS (${deletedAccounts.length})`}
                    armedLabel={`TAP AGAIN TO REMOVE ${deletedAccounts.length}`}
                    disabled={clearing}
                    onConfirm={() => clear('used', deletedAccounts.map((i) => i.code), deletedAccounts.length === used.length ? ['h-used', 'used-clear-all'] : [])}
                  />
                </div>
              ) : null}
              {clearError?.section === 'used' ? (
                <p role="status" className="type-body-s text-text-mid">
                  {clearError.text}
                </p>
              ) : null}
            </section>
          ) : null}

          {history.length > 0 ? (
            <section className="flex flex-col gap-2" aria-label="Expired and revoked invites">
              <h3 data-flip-id="h-history" className="type-label text-text-mid">
                EXPIRED &amp; REVOKED
              </h3>
              <div data-flip-id="history-toggle">
                <Button
                  variant="ghost"
                  size="s"
                  aria-expanded={showHistory}
                  onClick={() => setShowHistory((v) => !v)}
                >
                  {showHistory ? 'HIDE OLDER' : `SHOW ${history.length} OLDER`}
                </Button>
                {clearableHistory.length > 0 ? (
                  <ArmedButton
                    variant="ghost"
                    label="CLEAR HISTORY"
                    armedLabel={`TAP AGAIN TO CLEAR ${clearableHistory.length}`}
                    disabled={clearing}
                    onConfirm={() => clear('history', clearableHistory.map((i) => i.code), clearableHistory.length === history.length ? ['h-history', 'history-toggle'] : [])}
                  />
                ) : null}
              </div>
              {clearError?.section === 'history' ? (
                <p role="status" className="type-body-s text-text-mid">
                  {clearError.text}
                </p>
              ) : null}
              {showHistory
                ? history.map((invite) => (
                    <p key={invite.code} data-flip-id={`history-${invite.code}`} className="type-body-s text-text-low">
                      {formatCode(invite.code)}
                      {invite.note ? ` · ${invite.note}` : ''} ·{' '}
                      {invite.revoked_at ? `Revoked ${shortDate(invite.revoked_at)}` : `Expired ${shortDate(invite.expires_at ?? invite.created_at)}`}
                    </p>
                  ))
                : null}
            </section>
          ) : null}
        </div>
      )}
    </div>
  )
}
