# Review – Spec 16 Living Blobatars (`feature/living-blobs`)

> Reviewer: advisor · Date: 2026-12-22 · Against: `docs/specs/16-blobatars.md` (Approved v2), `docs/decisions.md` (step-1 gate and bundle lines), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: `main...feature/living-blobs` (main = v1.4.2). I had no shell, so I read the files on the branch directly instead of the diff: `components/{LivingBlob,Avatar}.tsx`, `features/blob/*` (registry, running, mood, summaryMood, useOwnMood, crewPlay, crewPlayLive, useCrewPlay, crewPlayContext, useGazeFollow, blobGaze), `animations/blobMotion.ts`, `lib/motion.ts` (`sequence.blob`), `lib/prefs.ts`, `styles/index.css` (blob block), `workouts/{useRecentWorkouts,useWeekCount}.ts`, `today/TodayPanel.tsx`, `me/MePanel.tsx`, `profile/ProfileSheet.tsx`, `crew/{CrewPanel,CrewRow,PrivateLine,MemberSheet}.tsx`, `workouts/SummaryPage.tsx`, `auth/{WelcomeView,LiveBlobatar}.tsx`, `landing/demoBlobs.ts`, and for reference `@supabase/postgrest-js` `PostgrestBuilder.then` and `blobatar` `motion.css` / `react.tsx`.
> **Not run:** no build, no tests, no browser, no device. AC 19–25 and the §16 checklists still need the measurements and the iPhone (S5).

**Verdict: good work, close to done. One must-fix (M1, the request sharing in `useRecentWorkouts` actually doubles every request). Five should-fix items. After M1 and the iPhone test of steps 6–9, this can go to `main` as 1.5.0.**

## What I checked

- **Privacy guard (§6.3, §10) – passes.** `crewPlay.ts` imports only *types* from `blobMotion` (which imports only the `BlobPose` type). It never imports `crew.ts`, rows, tags, moods or names. `crewPlayLive.ts` and `useCrewPlay.ts` don't either. A blob hands over `{ list, body, setPose, isRunning }`, and `list` is an opaque key (`rows`, `break`, `names`, `private`). There is no branching on member type. The scene kind, the pair, the reactor and the delays all use `Math.random()`. The builders only ever set `glanceUp/Down`, `happy`, `wink`, `wow` or `null`. Every scene ends with `setPose(null)` on both blobs, and so do `cancel`, `onInput`, pause and unmount. The displayed face is `reaction ?? playPose ?? mood`, so a data-face change during a scene shows only after it (§6.2). The one gap: the "never sleepy" rule is enforced by the code, not by the types (S3).
- **Scene lengths (AC 9):** Hello ≈ 1.74 s. Wink, Wow and Giggle ≈ 1.34 + 1.4 + 0.4 = 3.14 s. All are ≤ 3.5 s. The first scene comes after 4–8 s, later ones every 8–20 s, one at a time. Pairs never cross lists. Input, the hop (+2 s quiet) and a paused participant all stop or prevent a scene.
- **Pause rules and the cap (§8) – pass.** There is one shared IO, one `visibilitychange` listener (removed when the last blob unregisters), recompute batched in a microtask, and own-first then top-to-bottom slots (pure and unit-tested). Panel blobs are gated on the committed tab and `sheetOpen`. Paused = class only, with no remount. `maxRunning` is still the start value 16 (S5).
- **Reduced motion / "Animated blobs" – pass, with one exception.** `still` drives `.blob-still` (the same declarations as the library's reduced-motion block), no hop, squash or cheer hop (pose only), no scenes (`buildScene` returns null, the chunk is never loaded while still), no BL8, and no gaze (`eligible` needs `!still`). The switch takes effect without a reload. The exception is the sign-up `LiveBlobatar`, which ignores the switch (S4).
- **Tokens – pass.** Durations and eases come only from `duration` / `ease` / `sequence.blob`. The only literals are `transformOrigin: '50% 100%'` and the library's own CSS (accepted under L1).
- **Cleanup – passes.** Taps, holds and the cheer are created inside `contextSafe` / `useGSAP`, so unmount kills them. The play controller clears its timer, its input listeners, the scene and the hop on `detach`, and attach and detach can be repeated (Strict Mode). The gaze clears its release timer and stops the driver on drop. Its effect cleanups run release → drop in that order, so nothing is stranded. The registry unobserves on unregister. I found no leaked rAF or timer.
- **F20/F21 – intact.** The Today blob sits in the header, outside `listRef`. Flip still queries `[data-flip-id]` inside the list only, and the entering card and header stay excluded (`TodayPanel.tsx:317–319`). The Crew Flip targets the `<li>` rows. Blob transforms run on the inner `data-blob-body` span, which is never a Flip target.
- **Spec 14 – untouched.** Only the summary `<header>` changed (`SummaryPage.tsx:343–357`). `.action-bar` is unchanged.
- **Phone layout.** On Today the blob is absolutely centred in a `self-stretch` cell, so the header height comes from the text only (AC 25 still needs the screenshot). Crew rows use `inline-flex`, so no strut (deviation 7). See N3 for the labelled blobs on Me and the summary.
- **Blob button a11y (§9.1) – passes.** It is a real `<button type="button">` with `aria-label`, `aria-describedby` pointing to the sr-only hint, an SVG that is `aria-hidden` (library, when there is no title), the global keyboard-only focus ring with `rounded-full`, `.blob-button` with no callout or selection, and targets of 56/64/96 px. Keyboard clicks (`detail 0`) are never swallowed by a cancelled press.

## Coder deviations

| # | Deviation | Verdict |
|---|---|---|
| 1 | `LivingBlob` reads `ShellContext` instead of `usePanelActive` | **Accepted.** Same rule (`tab === panel` plus `sheetOpen`), and it works outside the shell (summary, Welcome, `/dev/ui`) without throwing |
| 2 | `useRecentWorkouts` shares concurrent initial loads, reloads always fetch fresh | **Accepted in principle, but broken as built (M1).** Reloads from Today and Me are also duplicated (S2) |
| 3 | Summary cheer holds `happy` from the start | **Accepted.** Optional polish in N2 |
| 4 | `buildScene(…, reactor)` | **Accepted.** The coin flip is `Math.random()` and the same for everyone, so privacy is unaffected and the scene variety is better |
| 5 | Library `gaze()` instead of `useGaze` | **Accepted.** Travel is set only through the inline `--mo-track-travel`, as `useGaze({ travel })` does, and there is no `.mo-eyes` rule |
| 6 | Scroll / wheel / pointerdown anywhere cancels a scene | **Accepted.** It matches T10. The cancel should glide, not snap (S1) |
| 7 | Non-interactive blobs are `inline-flex` | **Accepted.** See N3 for the button variant |
| 8 | `summaryMood` in its own file | **Accepted** |
| 9 | Crew play lazy via the static proxy | **Accepted.** Taps stay static. The chunk loads only after Crew has mounted with motion allowed. Blobs registered before the load are handed over |

## Findings

| ID | Where | Before | After | Why |
|---|---|---|---|---|
| M1 | `useRecentWorkouts.ts:60–69, 88–89` | `inFlight.result` is the raw `supabase.rpc(…)` builder. `Promise.resolve(request.result).finally(…)` calls `.then` once, and every `await result` calls it again | Store a real promise once: `const result = Promise.resolve(requestFirstPage())` (type `Promise<Awaited<FirstPage>>`) and await/`finally` that | `PostgrestBuilder.then` runs a **new fetch on every call** (`postgrest-js` `PostgrestBuilder.ts:212–290`). Today alone now sends 2 RPCs per load and per reload, and Today + Me send 3. So the sharing does the opposite of its goal, and `startedAt` no longer matches the request whose rows are applied. That matters for `useWeekCount`'s dedupe through `fetchedAt` |
| S1 | `blobMotion.ts:112–117`, `crewPlay.ts:208–214` | `cancel()` kills the timeline and `clearProps: 'transform'` at once, also when a scroll or tap cancels a visible scene | Give `cancel` a `smooth` flag. On input, tween both bodies to `{ xPercent: 0, yPercent: 0, rotation: 0 }` in `duration.fast` with `ease.snappy` and `clearProps`. Keep the snap for pause, still and unmount | Mid-scene, a blob is up to 14 % (glance) or 12 % (pop) of its height off its place and tilted 4–12°. Snapping that on a scroll start is a visible jump, and T10 says "nothing jumps". The pose already morphs back, so only the wrapper needs this |
| S2 | `useRecentWorkouts.ts:61–62, 106` | Every `onWorkoutSaved` reload starts its own request, and Today and Me are both mounted | Share reloads caused by the same change: bump a module-level `generation` in the `onWorkoutSaved` handler (once per event) and share `inFlight` when `inFlight.generation === generation` | Every save, upload or delete now costs 2 RPCs (4 with M1). Sharing by generation still never returns a list from before the change, which was the reason for deviation 2 |
| S3 | `blobMotion.ts:16` (`BlobHandle.setPose`) | `setPose: (pose: BlobPose \| null) => void`, so `'sleepy'` would type-check | Add `export type PlayFace = 'glanceUp' \| 'glanceDown' \| 'happy' \| 'wink' \| 'wow'` in `mood.ts` and type the handle as `setPose: (pose: PlayFace \| null) => void` | §6.3 rule 4 / AC 10 is binding and the spec says "enforced by its types". Today only the builder code keeps sleepy out, and a future scene could add it without any error |
| S4 | `LiveBlobatar.tsx:68` | The sign-up blob always idles. `prefs.livingBlobs` is passed only to the gaze | Add `className={still ? 'blob-still' : ''}` on the box (`still = reduced \|\| !prefs.livingBlobs`) | The pref is kept on logout (§9.2), so a user who turned motion off still sees this blob breathe on sign-up. With this fix, every living blob follows the switch (AC 17) |
| S5 | process (AC 19, 21–25, §16) | CPU, Network, the header screenshot and the final `maxRunning` are not recorded. Steps 6–9 still need the iPhone test | Before the release: the Safari Timeline on Today and Crew (10 s idle, switch on and off), the Network tab on the iPhone (no `blobGaze`), Today header before/after at 375 px, and the final `maxRunning` written into the PR and this review. Then the checklist below | §7 sets the budget, and step 3/10 are its gate. The spec requires the final cap value to be on record |
| N1 | `SummaryPage.tsx:356` | `wowAt = lastTileDelay + recordsAfter`, but the cue already waits `headlineDelay`, and `lastTileDelay` includes it too | `wowAt = lastTileDelay + sequence.progress.recordsAfter - sequence.focus.headlineDelay` (or define `wowAt` as absolute in `CheerCue`) | The "wow" lands 120 ms after NEW RECORDS starts instead of with it |
| N2 | `summaryMood.ts:27`, `SummaryPage.tsx:73` | `face: 'happy'` from mount, so the blob is already smiling before the cheer | Optional: pass `mood={cheered ? mood.face : 'idle'}` and set `cheered` when the cue fires | The smile arrives with the hop, a small reward beat. Deviation 3 is fine as it is |
| N3 | `LivingBlob.tsx:241, 247` | Labelled blobs are `inline-block` → `inline-block` | Use `inline-flex` on the button and `flex` on the body, like the non-interactive blobs | An inline-block chain inside a button can add a line-height strut of a few px under the 96 px (Me) and 56 px (summary) blob. Measure first. If Me's header is unchanged, ignore this |
| N4 | `index.css:591` | Still blobs keep the library hover lift on desktop (now as a snap) | `.blob-still .mo-root.mo-root:hover { transform: none; }` | With "off", nothing should move, not even 1.5 px on hover (desktop only) |
| N5 | `useCrewPlay.ts:31` | `live.current as never` | Type `live` as `{ safe: ContextSafeFunc; still: boolean }` and drop the cast | The cast hides any future mismatch in `createLiveCrewPlay`'s signature |
| N6 | `useRecentWorkouts.ts:86–101` | An older first-page response that resolves after a newer reload still overwrites `rows` and `fetchedAt` | Keep a per-hook `latest` counter and apply only the newest request's result | Old race, not new, but deviation 2 touches exactly this code |
| N7 | spec 16 header | "Release: MINOR 1.4.1 → 1.5.0" | "1.4.2 → 1.5.0" | `main` is v1.4.2 now |

## iPhone-Checkliste (staging, Schritte 6–9; Schritte 1–5 hat der Nutzer schon bestätigt)

- [ ] Crew: Jeder Blob atmet und blinzelt. PR / ON FIRE / BACK AT IT / Goal met lachen, NEW zwinkert, alle anderen schauen normal. Keiner sieht müde aus.
- [ ] Crew eine Minute liegen lassen, ohne zu tippen: Ab und zu schauen sich zwei Nachbarn an, und danach haben sie wieder dasselbe Gesicht wie vorher. Es wirkt lustig, nicht hektisch.
- [ ] Während einer Szene scrollen oder eine Zeile antippen: Die Szene hört sofort auf, und nichts springt (nach S1).
- [ ] Gruppe „Taking a break“ aufklappen und die Zeile „Also in the crew“ ansehen: Diese Blobs spielen auch. In der Zeile neigen sie sich zueinander.
- [ ] Mitglied öffnen: Sein Blob bewegt sich und reagiert auf Tippen. Die Crew dahinter steht still.
- [ ] Woche, in der alle ihr Ziel erreicht haben: Die Blobs hüpfen einmal mit EVERYONE HIT THEIR GOAL.
- [ ] Einstellungen → „Animated blobs“ aus: Auf Crew bewegt sich nichts mehr, und es gibt kein Spiel. Wieder an: alles läuft weiter, ohne neu zu laden.
- [ ] iOS „Bewegung reduzieren“ an: Auf Crew bewegt sich nichts, und es gibt kein Spiel.
- [ ] Crew zwei Minuten offen lassen, Handy in der Hand: Das Handy wird nicht warm (dazu die Safari-Timeline, S5).
- [ ] Abgemeldet die Startseite öffnen: Einige Demo-Blobs lachen oder zwinkern. Nach dem Aufpoppen bewegt sich keiner mehr.
- [ ] Nach M1: Netzwerk-Tab → Today öffnen → genau **ein** `workout_summaries`-Aufruf. Nach dem Speichern eines Trainings genau einer (nach S2).

## Outcome (2026-12-22)

- M1, S1–S4, N1 and N7 are fixed on `feature/living-blobs`.
- Added after the user test: data faces became short moments (BL12; idle most of the time).
- S5: the user ran the iPhone checklists for steps 1–9 and the 16-blob stress grid: smooth, no warm phone. `maxRunning` stays **16**.
- No Safari Timeline CPU recording (there is no Mac in the setup). The CPU targets were judged by feel on the device.
- Released as **v1.5.0**.
