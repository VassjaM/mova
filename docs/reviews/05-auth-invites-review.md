# Review – Spec 05 Auth & invites (`feature/auth`)

> Reviewer: advisor · Date: 2026-12-17 · Against: `docs/specs/05-auth-invites.md`, CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: the working tree of `feature/auth` (migrations, snippets, `src/lib/supabase.ts`, `database.types.ts`, `src/features/auth|invites|profile|me`, `src/animations/authMotion.ts`, `motion.ts`, `tokens.css`, `index.css`, `App.tsx`, `AppShell.tsx`, `sheets.ts`, `LINKS.md`, `decisions.md`). I read the files directly. I had no shell, so I ran no diff, lint, build, SQL or browser, and I did not check the commit bodies for Co-Authored-By. I checked the installed `@supabase/auth-js` (2.120.1) and `gsap` (3.15.1) sources in `node_modules` where behaviour mattered.

**Verdict: CHANGES REQUIRED.** The server side is solid. All three migrations match the spec character for character, and I found no way for a non-admin to create invites, change `role` or `username`, or read emails. The invite is consumed atomically in the user's own transaction.

Three client bugs block the merge:
- **M1:** opening MOVA offline after more than about 1 h logs the user out. This breaks the "offline at the gym" promise in §13.
- **M2:** a profile fetch that is still running can undo a logout.
- **M3:** the live Blobatar can go blank while the user types.

Each fix is small.

---

## 1. Findings by severity

### Must-fix

**M1 – Offline cold start with an expired token forces a logout.** `src/features/auth/AuthProvider.tsx:81-87`
I checked `@supabase/auth-js` 2.120.1 (`GoTrueClient.js:2544-2570` and `:3722-3734`). When the stored access token has expired, `getSession()` tries a refresh. If that refresh fails because there is no network, it returns `{ session: null, error }`. `_emitInitialSession` then calls our listener with `INITIAL_SESSION` and a `null` session. **The session stays in storage**, because retryable errors do not remove it.

Our handler treats that `null` as "signed out":
- it clears `mova.profile`;
- it shows "You were logged out";
- it redirects to `/login`.

This is the normal gym case: the app was last used more than 1 h ago, and the gym has weak or no signal. It breaks §13 ("Offline at app start … no forced logout on network errors") and the §18 airplane-mode check. When the network comes back, supabase-js refreshes in the background and emits `TOKEN_REFRESHED`, which we ignore. The user stays stuck on `/login` with a valid session.

A truly ended session looks different. A revoked refresh token or a deleted user makes auth-js remove the session and emit `SIGNED_OUT`, and storage is empty afterwards.

*Fix:*
1. Split the first branch. `SIGNED_OUT` keeps today's behaviour. For `INITIAL_SESSION` with `!session`, first call `readStoredUser()`:
   - **Storage is empty:** today's behaviour (`signedOut` + `sessionEnded`).
   - **Storage still holds a session** (the refresh failed for network reasons): do **not** clear the cache and do not change a `signedIn` state. If the state is `loadingProfile`, switch it to `profileError` for that user id, so the screen shows Retry and Log out instead of an endless splash.
2. Handle `TOKEN_REFRESHED` (and `SIGNED_IN`) when the state is `profileError` or `loadingProfile`: call `loadProfile(session.user.id)`, so the app recovers by itself once the network is back.
3. Add a comment that explains why `INITIAL_SESSION` + `null` is not proof of a logout (auth-js keeps the session on retryable refresh errors).

*Spec note for the main session:* §4.3 currently says "`INITIAL_SESSION` with `null` … → `signedOut`". It should be amended in the same way after the fix. I did not edit the spec (this review is the only file I may write).

**M2 – A profile response that arrives late can undo a logout or show the wrong user.** `src/features/auth/AuthProvider.tsx:40-75`
`loadProfile` always ends with `setState(s => s.status === 'unconfigured' ? s : { status: 'signedIn', … })` and `writeCachedProfile(profile)`, whatever happened in the meantime. On the slow gym network, the boot revalidation can wait up to about 30 s for the token refresh.

Two ways this goes wrong:
1. **Logout during the fetch.** The user logs out while the boot revalidation is still running. When the response arrives, the state flips back to `signedIn`, the shell renders again without a session, and the profile is written back into `mova.profile` after logout had cleared it.
2. **Account switch.** User A logs out and user B logs in while A's fetch is still running. A's late response can replace B's profile. The `inflightRef` also gets reset to `null` by the wrong call's `finally`.

*Fix:*
1. Apply a result only if it still belongs to the current state: in both the success branch and the 0-rows branch, check `(s.status === 'loadingProfile' || s.status === 'signedIn') && s.userId === userId`. Otherwise return `s` unchanged.
2. Write the cache only under the same condition. Check `stateRef.current` before `writeCachedProfile`. Also skip the 0-row `signOut` when the user id no longer matches.
3. Make the in-flight guard per call: `const token = Symbol(); inflightRef.current = { userId, token }`, and in `finally` reset it only if `inflightRef.current?.token === token`.

**M3 – The live Blobatar can go blank while the user types.** `src/features/auth/LiveBlobatar.tsx:40-58`
`useGSAP` runs with the default `revertOnUpdate: false`, so the previous run's `fromTo` keeps running. Step by step:
1. A debounce fires while the previous fade (`base` = 240 ms) is still running. This happens to anyone who types about 5 characters per second, because each new debounce fires 200–240 ms after the last one.
2. `gsap.to(oldLayer, { opacity: 0, overwrite: 'auto' })` removes only the **opacity** part of the old `fromTo`. Its `scale` part keeps running.
3. That old tween finishes, and its `onComplete` (with the old `newestId`) runs `filter(id === oldId)`. This **removes the newest layer**.
4. The remaining old layer is still being faded to 0.

Result: an empty circle until the next change.

The same happens under reduced motion, because `scale: 1 → 1` is still a tweened property.

*Fix:*
1. Before animating, `gsap.killTweensOf(box.children)`. Killed tweens do not fire `onComplete`.
2. Make the cleanup safe against stale callbacks: `setLayers((current) => (current[current.length - 1].id === newestId ? current.slice(-1) : current))`.
3. Under reduced motion, tween opacity only (no `scale` key at all).

### Should-fix

**S1 – Sign-up history after a reload on step 2.** `src/features/auth/SignupPage.tsx:69-70, 186, 189-191`
Browsers restore `history.state` on reload. After a reload on step 2:
1. The entry still carries `{ signupStep: 2 }`, but `unlocked` is false, so step 1 shows. That part is correct.
2. NEXT pushes a **second** step-2 entry. The history is now `[step2 (stale), step2]`.
3. BACK runs `navigate(-1)` and lands on the stale entry, so the page stays on step 2. BACK appears broken. Browser back from step 1 also behaves differently from what the user sees.

*Fix:* on mount, if `location.state?.signupStep === 2 && !unlocked`, run `navigate({ pathname, search }, { replace: true, state: null })` once (guard it with a ref for StrictMode).

**S2 – Possible "YOU'RE IN." flash during sign-up.** `src/features/auth/SignupPage.tsx:199-235, 238`
auth-js emits `SIGNED_IN` **inside** `signUp()`, before the promise resolves. Our listener sets `loadingProfile` before `setJustSignedUp(true)` has run. If React renders in between, `signedInHere` is briefly true, and `AlreadySignedIn` mounts with its own A1 entrance.

*Fix:* call `setJustSignedUp(true)` **before** `await supabase.auth.signUp(...)`, and reset it to `false` in the error and no-session branches. This is safe, because `signedInHere` also requires a state other than `signedOut`.

**S3 – An old error shake replays after BACK.** `src/animations/authMotion.ts:47-68` with `SignupIdentityStep.tsx:47`
`identityTick` keeps its value. Step 1 unmounts on NEXT and mounts again on BACK, and `useFieldErrorFeedback` runs on mount whenever `tick > 0`. So every BACK after any earlier step-1 error shakes the fields again, with no error shown.

*Fix:*
1. In `useFieldErrorFeedback`, remember the tick at mount (`const mountTick = useRef(tick)`) and return early while `tick === mountTick.current`.
2. For the "username taken at submit" path, the error text and its A5 fade are enough. Instead of the shake, focus the username field after the step change: keep a `pendingFocus = 'username'` ref, and use it in the `[phase, shown]` focus effect instead of the `h1`.

**S4 – Flip mixes up invite cards and history rows, and the section headers jump.** `src/features/invites/InvitesSheet.tsx:224, 256` and `InviteCard.tsx:50` (this is the coder's A7 risk)
The open card, the used row and the history row all use `data-flip-id={invite.code}`. When the History section is expanded and the admin revokes, Flip matches the big card with the small `<p>` row and morphs one into the other (size and position). A refetch that turns an open card into a used row does the same.

Also, the section headers (`OPEN · n`, `USED`, `EXPIRED & REVOKED`) and the disclosure button are not Flip targets. They jump while the rows around them glide.

*Fix:*
1. Prefix the ids per section: `open-${code}`, `used-${code}`, `history-${code}`. A revoked invite then leaves Open and enters History through `onEnter`, which already fades it in.
2. Give the section headers and the disclosure button stable ids (`data-flip-id="h-open"`, `"h-used"`, `"h-history"`, `"history-toggle"`), so everything below a change moves together.
3. Update the `querySelector` calls for `fresh` and `card` to use the `open-` prefix.

**S5 – Revoke has no busy state and fails silently.** `src/features/invites/InvitesSheet.tsx:119-146`, `InviteCard.tsx:44-47`
1. `armed` stays true for 3 s after the second tap, so a third tap sends a second `update`. It returns 0 rows and starts a refetch while the card is still fading.
2. An error only goes to `console.error`. The admin sees the card stay with no explanation.

*Fix:*
1. Pass a `revoking` flag to the card and set `loading` on the REVOKE button while the request runs. Ignore taps while it is set.
2. On error, show "Couldn't revoke. Try again." under the actions (`body-s`, `--danger`) and disarm.

**S6 – Password change may not update the Keychain entry.** `src/features/profile/ProfileSheet.tsx:99-112`
The change-password form has a `new-password` field but no username field. Safari then cannot tell which Keychain entry to update. Acceptance #16 ("new password works on the next login") and the Face ID autofill depend on that entry.

*Fix:* add a hidden username field as the first child of that form: `<input type="email" name="email" autoComplete="username" value={email} readOnly hidden />`. Apple documents this pattern for password-change forms.

**S7 – The spoken invite code may not be announced.** `src/features/invites/InviteCard.tsx:52`
`aria-label` on a `<p>` (role paragraph) is prohibited in ARIA 1.2, and VoiceOver often ignores it. §12 requires the spelled-out code.

*Fix:* mark the visible code `aria-hidden="true"` and add a sibling `<span className="sr-only">{spokenCode(invite.code)}</span>`.

### Nice-to-have

- **N1 – Reduced-motion step entrance uses the wrong duration.** `authMotion.ts:117`: A2 says "crossfade, `fast` each". Use `duration: reduced ? duration.fast : duration.base`.
- **N2 – More error mappings.** `authErrors.ts:50-62`: map `email_address_invalid` / `validation_failed` to `{ text: 'Enter a valid email address.', field: 'email' }`. Today a typo such as `max@x` shows "Something went wrong".
- **N3 – Stricter `safeNext`.** `safeNext.ts:6`: also reject control characters (`/[\u0000-\u001f]/`). It is not exploitable today, because `navigate()` never leaves the origin. This is defence in depth, in case `next` is ever used with `location.assign`.
- **N4 – More smoke-test checks.** `rls_smoke_test.sql`: add M4 `update public.profiles set username = 'x' where id = '<MEMBER_UUID>'` (expect permission denied). Add D4: un-revoke, `update public.invites set revoked_at = null where revoked_at is not null` (expect `UPDATE 0`). These cover acceptance #8 and #10 completely.
- **N5 – One visibility toggle.** The styleguide toggle uses a text glyph (`ComponentSections.tsx:214`). Move `EyeIcon` + `VisibilityToggle` from `AuthPage.tsx` into `src/components/VisibilityToggle.tsx` and use it in both places. The styleguide then shows the real component.
- **N6 – Decorative icons.** Add `aria-hidden="true"` to the inline SVG icons in `InviteCard.tsx:12, 21` and `ProfileSheet.tsx:16`.
- **N7 – Debounce as a token.** `LiveBlobatar.tsx:7`: move `DEBOUNCE_MS` to `sequence.auth.blobDebounce: 0.2`, next to `revokeArm` (a timer tuned together with A3).
- **N8 – Login notice disappears too early.** `LoginPage.tsx:91`: the "You were logged out" card disappears the moment the state turns `loadingProfile` after LOG IN, so the layout jumps before A9. Keep it while `submitted` is true (store the notice in a ref on mount).
- **N9 – A4 on the code field.** The invite-code format error (`SignupPage.tsx:125-128`) does not shake, but A4 lists "invalid code". Wrap the code field in a group with `useFieldErrorFeedback`.
- **N10 – Open invites of a deleted admin stay valid.** `created_by … on delete set null` keeps a deleted admin's open invites redeemable. This is acceptable with one admin. Add a one-line note to `decisions.md` when it is next touched.
- **N11 – Gate screen titles.** `GateScreens.tsx`: set `document.title` (`MOVA` is enough) on the gate screens.

### Security / RLS (highest priority): checked, no findings

| Check | Result |
|---|---|
| Migrations vs spec §5.1–§5.3, §6 | Identical. Idempotent (`if not exists`, `create or replace`, `drop … if exists`) |
| `search_path` | `set search_path = ''` on **every** function. All references are schema-qualified (`public.`, `extensions.`) |
| `security definer` | Only `is_admin` (needed against RLS recursion), `check_signup` (anon RPC, returns only status, inviter name, and username availability with a valid code) and `handle_new_user` (trigger, owner `postgres`). The hook is **not** definer, as the docs advise |
| Function exposure | `invite_status`, `normalize_invite_code`, `handle_new_user`, `before_user_created` revoked from `public/anon/authenticated`. `is_admin` and `generate_invite_code` only for `authenticated` (both harmless). `check_signup` for `anon` + `authenticated` |
| Table privileges | `revoke all` first, then `select` + `update(display_name, show_on_dashboard)` on profiles. `select`, `insert(note)` and `update(revoked_at)` on invites. No insert/delete on profiles, no delete on invites |
| Non-admin creates an invite | Blocked: the insert policy needs `is_admin()` **and** `created_by = auth.uid()`, and `created_by` is not even grantable (default only) |
| Role / username change | Not grantable. `user_metadata` changes later via `updateUser` have no trigger on update, so they change nothing |
| Admin abuse | Cannot un-revoke (`using … revoked_at is null`), cannot touch used invites, cannot change `code`, `expires_at`, `used_*` or `created_by` |
| Atomic consumption / race | One `update … where used_at is null and revoked_at is null and not expired`. Under READ COMMITTED the loser waits for the row lock, re-checks, matches 0 rows and raises, so its `auth.users` row rolls back. The profile is inserted first, so the `used_by` FK holds |
| Hook disabled or payload differs | The trigger alone still blocks (only the messages get generic). The docs confirm `user.user_metadata` in the payload, though their example is empty. Keep the live check in §16.6 step 4 |
| Email leak | `profiles` has no email. The email exists only in the user's own session (`AuthProvider`, Profile sheet). The `invites` embed reads only `username, display_name` |
| Embed name | `invites_used_by_fkey` is Postgres' default name for the inline `references` on `used_by`. It is correct and matches `database.types.ts` |
| Keys | Only the publishable key in `supabase.ts`. No `service_role` / `sb_secret_` in `src/`. Acceptance #12 must still be checked on the build output |

---

## 2. Spec conformance

| § | Status | Notes |
|---|---|---|
| 4.1 Routes, titles, `safeNext` | ✅ | `/login`, `/signup` behind `ConfigGate`; `/:tab/*` behind `RequireAuth`; `next` omitted for `/today`; `//` and `\` blocked |
| 4.2 Client options | ✅ | `storageKey 'mova.auth'`, `detectSessionInUrl: false`, `createClient<Database>` |
| 4.3 Boot / gate | ❌ | Synchronous initial state ✅, profile cache ✅, one subscription with deferred calls ✅. M1, M2 |
| 5 / 6 / 7 SQL | ✅ | See the security table |
| 8.1 Calls and types | ✅ | Hand-written types in gen-types format with the header comment. `maybeSingle` for the profile and for revoke handles the 0-row cases |
| 8.2 Error mapping | ✅ | Matches on `message` codes, so it works whatever HTTP status the hook returns. N2 |
| 9.1 TextField | ✅ | 17 px input, focus ring on the wrapper, `aria-invalid`/`describedby`, prefix/trailing, `passwordrules` passthrough |
| 9.2 Login | ✅ | Real form, autocomplete attributes, errors only after submit, A9. N8 |
| 9.3 Sign-up | ⚠️ | States, normalization, 2 forms, auto-suggest, inviter line ✅. S1, S2, S3 |
| 9.4 Welcome | ✅ | Ring, never gold, long-name switch, LET'S GO replace |
| 9.5 Me panel | ✅ | Real header (static xl), Profile row, Invites row only for admins, Settings/Admin removed |
| 9.6 Already signed in | ✅ | |
| 9.7 Sharing | ✅ | `navigator.share` synchronous in the tap, `AbortError` swallowed, button hidden without share support, clipboard fallback field, `PRODUCTION_HOST` hint |
| 9.8 Profile sheet | ⚠️ | No primary button ✅, SAVE enable rule ✅, morphs + live regions ✅. S6 |
| 9.9 Invites sheet | ⚠️ | Create/Open/Used/History/Empty/Loading/Error ✅, `adminOnly` redirect ✅. S4, S5, S7 |
| 9.10 Gate screens | ✅ | N11 |
| 10 Gestures | ✅ | No new gestures; every action is a button |
| 11 Animations | ⚠️ | See §4. M3, S3, S4, N1 |
| 12 Accessibility | ⚠️ | One `main` and one `h1` per view, focus moves to the `h1` (not on first paint), `role="alert"` for global errors, live regions. S7 |
| 15 Docs | ⚠️ | `LINKS.md` and `decisions.md` ✅. **`.env.example` not updated** (permission denied for the coder; the user updates it by hand). Acceptance #23 stays open until then |

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | Logout → `/login` without `?next`; an expired session gets `?next=<path>` via a `manual` flag | **Accept.** After a deliberate logout there is nothing to return to, and `manual` also correctly suppresses the "You were logged out" notice |
| 2 | Extra values in `sequence.auth` (incl. `revokeArm: 3`) | **Accept.** That is the spec 01 §9 pattern. `revokeArm` is a timer like `copiedHold` and uses the same unit (seconds). N7 adds the debounce |
| 3 | Blur as CSS token `--blur-morph` | **Accept.** A8 is pure CSS, so `tokens.css` is the right home. The reduced-motion override removes the blur |
| 4 | Welcome headline switches at > 10 characters | **Accept.** At 64 px Bebas and 390 px wide, about 13–14 characters fit per line, so 10 is a safe, conservative heuristic. Count with `[...displayName].length` so emoji count as one |
| 5 | "OFFLINE." headline on `/signup` | **Accept.** Every view needs an `h1` (§12), and it matches "HMM." |
| 6 | Used / history rows are plain `div`s, not Cards | **Accept.** §9.9 asks for Cards only for open invites; rows keep the quiet hierarchy |
| 7 | Styleguide password toggle uses a text glyph | **Accept for now.** N5 replaces it with the real component |
| – | `.env.example` not updated | **Noted.** The user adds the §15 block by hand. Acceptance #23 stays open |

**Coder's risks:**
- **Hook payload:** the docs confirm `user.user_metadata`. The trigger is the real guarantee regardless. Keep the bootstrap live check (§16.6 step 4) and report the result.
- **set-state-in-effect warnings:** acceptable where an effect starts a network check (`SignupPage.tsx:108-112`) or mirrors a ref. Do not refactor; a short comment is enough.
- **Reload/back:** S1.
- **A7 Flip:** S4.
- **SplitText `mask: 'words'`:** supported. gsap 3.15.1 types declare `mask?: "lines" | "words" | "chars"` (`types/split-text.d.ts:77`), and `SplitText.create` exists since 3.13. `split.revert()` runs on cleanup ✅.

---

## 4. Animation review

| Before | After | Why |
|---|---|---|
| Stale `onComplete` of the previous blob fade drops the newest layer (`LiveBlobatar.tsx:54`) | `killTweensOf(box.children)` before animating; keep only if the newest is still last | The avatar must never go blank mid-typing (M3) |
| Reduced motion still tweens `scale: 1 → 1` on the blob (`LiveBlobatar.tsx:48`) | Opacity-only tween under reduced motion | One less overlapping property, and the reduced path is truly opacity only |
| Step 1 shakes again on every BACK (`authMotion.ts:52`) | Ignore the tick value present at mount | Feedback must answer a user action, not a remount (S3) |
| Card ↔ history row share a Flip id (`InvitesSheet.tsx:256`) | Section-prefixed ids + ids on headers | No size morph between unrelated elements; everything below glides together (S4) |
| Reduced A2 entrance at `base` (`authMotion.ts:117`) | `fast` | Matches the A2 reduced column (N1) |

What is good:
- A1 waits for `whenSplashLeaving()`, uses non-uniform delays and has an opacity-only reduced path.
- A2 runs out then in, sequentially, under 400 ms in total; interrupted exits clear their props.
- A4 keyframes with `soft`; no shake under reduced motion.
- A6 uses the rare `bouncy` only on the first-time moment and splits words behind a mask; the reduced path is a plain fade.
- A8 is a pure CSS transition that can be interrupted. The width is locked by the grid cell. The blur is dropped under reduced motion.
- A9 fades out before `navigate`.
- Nothing animates on keystrokes or on the visibility toggle.
- Every value comes from `motion.ts` / `tokens.css`. I found no color, duration or easing literal in the feature folders.

---

## 5. Only verifiable live (Supabase + iPhone)

- Appendix A smoke test (A1–D3, plus N4 if added). Acceptance #1–#6 in the Network tab, including whether the hook's 403/422 arrives as such or as a 500 (#4).
- Airplane mode, then open MOVA more than 1 h after the last use: the shell shows, with no logout (after M1). Turn the network back on: data calls work without a reload.
- Type a username at a steady ~5 characters per second: the blob never goes blank (after M3).
- Reload on step 2, NEXT, BACK: step 1 (after S1). iOS edge swipe on step 2: one A2 transition, no double animation.
- Change the password in Profile, log out, log in with Face ID: the Keychain offers the **new** password (after S6).
- VoiceOver on an invite card spells out the code (after S7).
