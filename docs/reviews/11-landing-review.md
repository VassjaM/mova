# Review – Spec 11 Start page (`feature/landing`)

> Reviewer: advisor · Date: 2026-12-22 · Against: `docs/specs/11-landing.md` (Approved v2), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: commits `a001053`, `f3d7e8e`, `494594e`, `2bb3147`, `9073a3d` (against `staging`). I read the files directly, in this order:
> 1. Routing and gate: `App.tsx`, `features/auth/{SignedOutOnly,RequireAuth,authPages,AuthProvider (manual/notice),LoginPage (navigate),AuthPage,GateScreens}`, `app/splash.ts`, `main.tsx` (scroll restoration).
> 2. Page: `features/landing/{LandingPage,LandingMoments,HoldDemo,DemoBlob,demoBlobs}`, `components/{Button,ButtonLink,Card,Avatar,ProgressRing (imports)}`.
> 3. Motion and tokens: `animations/{landingMotion,arc,useReducedMotion,holdToLog (constants)}`, `lib/motion.ts` (`sequence.landing`), `styles/{tokens,typography,index}.css`.
> 4. Docs: `LINKS.md`, `docs/decisions.md`.
>
> **Not run:** no `tsc`, `oxlint`, `vite build` or browser, and no git diff against `staging`. Visual parity of `/login` and `/signup` is judged by reading: the files that render them are unchanged, and `Button.tsx` only moved its class strings into `buttonClass()`.

**Verdict: almost ready for staging.** Fix two small must-fix items first:
- **M1:** on a return visit, the record number stays chalk.
- **M2:** `/login` and `/signup` can open scrolled down.

Fix S1–S3 in the same round. Each fix is a few lines.

Summary:
- **The routing gate is correct** in every case I traced:
  - `/` signed in, loading or with a profile error goes to `/today` before the lazy page renders, so the chunk is never requested.
  - Signed-out `/today` without `manual` / `notice` goes to `/`.
  - Logout and "session ended" still go to `/login`.
  - `/?invite=` is forwarded first, with `encodeURIComponent`.
  - `/?next=` is ignored.
  - A sign-in from another tab moves the visitor off the page.
- **No Supabase calls, no storage, no member data** in `src/features/landing` (grep). Seeds all contain a hyphen.
- **Reduced motion is covered** for L1, L3, L5, L6 and L7 on the normal path, all through a synchronous, reactive `useReducedMotion`. The only gap is a mid-visit toggle (S1).
- **Tokens:** colours and type come only from tokens. Durations and eases come only from `motion.ts`. Three motion constants are copied instead of shared (N1).
- **Nothing in the signed-in app changed** apart from the one `RequireAuth` line. `LoginPage`, `SignupPage`, `AuthPage`, `authMotion.ts` and `AuthProvider.tsx` are untouched.

---

## 1. Findings by severity

### Must-fix

**M1 – After a return visit, the record number stays chalk.** `src/features/landing/LandingMoments.tsx:141`, `src/animations/landingMotion.ts:117, 149`

The number only turns gold through the L6 tween inside `useMomentReveal`. With `instant` (back from `/login` / `/signup`, or no IntersectionObserver), that hook returns at `:117`, so the badge is gold but "82.5" stays `text-text-hi`. The card then says "gold means a record" and shows a chalk record. Every T4 / T5 back-swipe hits this. Spec §6.2 says "everything is shown at once", which means the final state.

*Fix:* pass `instant` into `LandingMoments` and render the number with `instant ? 'text-accent' : 'text-text-hi'`. The tween path stays as it is: it writes an inline colour over the class.

**M2 – `/login` and `/signup` inherit the start page's scroll position.** `src/main.tsx:10` (`history.scrollRestoration = 'manual'`), `src/features/landing/LandingPage.tsx:27-30`

Nothing resets the window scroll on these routes. Here is what happens:
1. A visitor scrolls to the closing section and taps JOIN WITH A CODE or "Already a member? Log in".
2. The next page renders at the old `scrollY`, clamped to its own height.
3. Sign-up (step 1 with the XL blob) and login on a 375 × 548 viewport are taller than the screen, so they open scrolled part-way: the brand label and headline are cut off. That breaks acceptance 5 ("pixel-identical").
4. On the way back, the start page opens at whatever position the auth page had, not "scrolled to the top" (§8).

The fix belongs in the landing, because login and signup must stay untouched.

*Fix:* in `LandingPage`, add one layout effect:
```ts
useLayoutEffect(() => {
  if (returning) window.scrollTo(0, 0) // back from /login: start at the top (§8)
  return () => window.scrollTo(0, 0) // the next page (login, signup) starts at the top
}, [returning])
```
The cleanup runs in the same commit that mounts the next page, so the next page is first painted at the top.

### Should-fix

**S1 – Switching Reduce Motion mid-visit hides cards that were already revealed.** `src/animations/landingMotion.ts:114-127, 199`

`useMomentReveal` depends on `reduced` with `revertOnUpdate: true`. When the setting flips, GSAP reverts the context and the effect runs again. `gsap.set` then hides **every** `[data-reveal]` card again, the gold number turns back to chalk, and all blobs are hidden. Cards above the viewport now reveal a second time when the visitor scrolls back up. That breaks acceptance 11 ("nothing reveals again") and spec §8 ("running entrances finish, later ones use the reduced path"). The hero hook is fine: it returns early because `heroPlayed` is set.

*Fix:*
- Read `reduced` through a ref (`reducedRef.current`) inside `reveal` / `extras`, and use `dependencies: [instant]` without `revertOnUpdate`.
- If a card reveals while reduced is on but it was hidden with travel, `gsap.set(card, { y: 0 })` first, then fade. Do the same for blobs (`scale: 1`) and the badge, so the reduced path never moves anything.

**S2 – "Start a scroll on the disc → the page scrolls" cannot work: the demo is `touch-none`.** `src/features/landing/HoldDemo.tsx:241`

The spec contradicts itself here, and the mistake is mine. §6.5 copies spec 01 §9.5 (`touch-action: none`), but §8 and T8 expect the page to scroll. Spec 01 was written for a button pinned at the bottom of the focus screen. On a scrolling page, a 112 × 112 px `touch-none` disc is a scroll trap in the middle of the first card: a thumb that lands on it while flicking does nothing.

*Decision:* use `touch-pan-y` on the landing demo only; the real button stays `touch-none`. When a finger moves vertically, iOS starts scrolling and fires `pointercancel`, which already runs `cancel('other')` with no hint. Holding still works as before. `select-none` and `-webkit-touch-callout: none` still block the loupe and the callout, and `pan-y` also disables double-tap zoom. I will amend spec 11 §6.5 accordingly. T8 below confirms it on the device.

**S3 – The poster headline may be read as three separate items by VoiceOver.** `src/features/landing/LandingPage.tsx:69-78`

Each line is a block `span` inside a clip-mask `span`. iOS VoiceOver often makes block-level children separate swipe stops, even inside one heading, so the "one heading" promise of §6.1 / acceptance 15 is fragile.

*Fix:* the h1 holds `<span className="sr-only">Show up. Log it. Together.</span>` followed by the visual lines in an `aria-hidden="true"` wrapper. The animation selectors stay the same. Tell me the result of check 9 either way.

### Nice-to-have

- **N1 – Copied motion constants.** `landingMotion.ts:210-212` repeats `SQUEEZE`, the label blur and the check start scale (also literals in `holdToLog.ts:21, 173`). Importing from `holdToLog.ts` would pull MorphSVG into the signed-out chunk, so instead move them into `sequence.holdToLog.squeeze` in `motion.ts`. Read the blur from the existing `--blur-morph` token. Both files then share one source (acceptance 18).
- **N2 – The check scales from its top-left corner.** `landingMotion.ts:306-311`. GSAP's default `transformOrigin` for SVG elements is the top-left of the box, so the 0.9 → 1 scale drifts to the lower right. Add `transformOrigin: '50% 50%'` to the `fromTo`.
- **N3 – Reduced early release snaps the ring.** `landingMotion.ts:272-275`. Spec §6.5 says "ring + colour only, `fast`". Tween `progress` to 0 over `duration.fast` instead of setting it. It is opacity-free stroke drawing, which is allowed under reduced motion.
- **N4 – Use the existing `card-grid` utility.** `LandingMoments.tsx:91`. `index.css:133` already has `minmax(min(var(--card-min), 100%), 1fr)`, which cannot overflow below 320 px (zoomed text, narrow foldables). `col-span-full` on M5 works the same with it.
- **N5 – Lint warning on `Button.tsx`.** My spec asked for `buttonClass` in `Button.tsx`. That breaks Fast Refresh's "components only" rule. Move `buttonClass` and its two maps to `src/components/buttonClass.ts` and import it in both `Button` and `ButtonLink`. This is a deliberate change of the spec; I accept it.
- **N6 – Back from Today right after a login (question for you).** Start page → LOG IN → login replaces itself with `/today`, so history is `[/, /today]`. A back swipe on Today goes to `/`, which sends a signed-in user straight back to `/today` (replace). Safari's swipe preview may show the start page for a moment, and Today mounts again. This happens once per login, which is rare. The only clean fix would touch `LoginPage`, which the spec keeps frozen. Check it in step 11 and tell me if it bothers you.
- **N7 – Trailing slash.** `RequireAuth.tsx:16` compares `pathname === '/today'`, so a signed-out `/today/` goes to `/login`, not the start page. If you want, compare `pathname.replace(/\/$/, '')`.

### Animation table (emil-design-eng format)

| Before | After | Why |
|---|---|---|
| Return visit: badge gold, number chalk (`LandingMoments.tsx:141`) | Final state rendered as `text-accent` when `instant` | A skipped entrance must land on the end state, not on the start state |
| `revertOnUpdate` + `reduced` dependency (`landingMotion.ts:199`) | Ref for `reduced`, dependencies `[instant]` | A settings change must not replay or re-hide what was already shown |
| `touch-none` on a disc inside a scrolling page (`HoldDemo.tsx:241`) | `touch-pan-y` on the demo | A gesture surface must not trap the page's main gesture |
| Check `scale 0.9 → 1` from the SVG default origin (`landingMotion.ts:308`) | `transformOrigin: '50% 50%'` | Scale from the visual centre, or the check drifts |
| Reduced release snaps the ring (`landingMotion.ts:273`) | Ring back over `fast` | The fill is information; a short draw-back reads better than a jump |

What is good:
- **L1:** it waits for `whenSplashLeaving()` and the hidden state is set before paint, so nothing flashes. Opacity never blocks the tap on LOG IN. The y offset sits on a wrapper `div`, not on the `pressable` link, so GSAP and the CSS press transition never fight. `clearProps` hands everything back. Total ≈ 0.54 s.
- **L3:** one observer, unobserve after the reveal, DOM-ordered non-uniform stagger, start only after the splash. No scroll listeners and no leftover `will-change`.
- **L5:** asymmetric timing (0.7 s linear press, 0.2 s snappy release), a re-press continues from the current fill, presses during completion are ignored, the Enter auto-repeat guard works, unmount cleans up through `useGSAP`, and window blur and hidden tab cancel the hold. The `bouncy` settle fits a rare first-time moment.
- **L7:** never from scale 0, a scattered crowd order, and the empty "+" spot fades only and comes last.

---

## 2. Spec conformance (§15)

| # | Status | Notes |
|---|---|---|
| 1–2 Routes signed out | ✅ by reading | `/` renders the page; `/today` → `/` (replace); deep links → `/login?next=…` unchanged |
| 3 Signed in, no frame | ✅ by reading | `SignedOutOnly` decides synchronously; the lazy page is never rendered, so the chunk is never requested. Device check in step 12 |
| 4 Logout / session ended | ✅ | `manual` and `notice` are checked before the `/today` rule |
| 5 Login / signup unchanged | ⚠️ | Files untouched, but they inherit the scroll position: **M2** |
| 6 Back without an entrance | ⚠️ | `heroPlayed` works; position and gold: **M2, M1** |
| 7 Invite forward | ✅ | First in the guard, encoded, replace |
| 8 Height budget, no wrap | ✅ by reading | The layout adds up to 548 px at 375 × 548; device check open |
| 9 One chalk control, gold only in M4 | ✅ | The demo's chalk flood is momentary feedback, not a control |
| 10 L1 | ✅ | After the splash, ≤ 0.6 s, tappable, no second wordmark |
| 11 L3 once | ⚠️ | ✅ on the normal path; mid-visit Reduce Motion: **S1** |
| 12 Ring, gold | ⚠️ | ✅ first visit; return visit: **M1** |
| 13 Hold demo | ⚠️ | ✅ except "scroll from the disc": **S2** |
| 14 Reduced motion | ✅ (S1) | Every builder has its branch; the nudge is skipped; the ring fill stays |
| 15 VoiceOver | ⚠️ | Labels, `aria-hidden` visuals, `alt=""`, live region ✅; headline: **S3**; device test open |
| 16 No Supabase | ✅ | No import, no fetch, no storage in `features/landing` |
| 17 Budgets | ✅ per the coder | `authPages` 5.70 → 11.16 kB gzip (limit 12, 0.84 kB left); entry unchanged; P2 +131 B |
| 18 Tokens only | ✅ (N1) | No colour or ease literals; layout px as stated in the spec |
| 19 Blobs | ✅ | 5 / 14 / 5 + 1, hyphenated seeds, static `<img>`, outlines in the surface colour, pop once, opacity-only when reduced. No `/dev/landing` |
| 20 Tiers | ✅ by reading | Medium 2 columns + full-width M5, actions ≤ 400 px; expanded sticky hero, no scroll cue |
| 21 Docs | ✅ | LINKS.md rows (start page, Today, Login), decisions.md entries; spec 05 note added by me (see §4) |

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | Hold demo ring uses `setArc` instead of DrawSVG | **Accept.** It is the same helper as `ProgressRing` and the real button, cheap per frame, and needs no plugin. I will update the wording of spec §6.5 |
| 2 | Extra `DemoBlob.tsx` wrapper | **Accept.** It carries the outline, the data attributes and the GSAP target without touching `Avatar` |
| 3 | M2–M5 grid with `auto-fit` + M5 full row | **Accept.** It gives 1 / 2 / 1 columns on compact / medium / the expanded right column, as specified. Prefer the `card-grid` utility (N4) |
| 4 | Entrance / reveal skipped without IntersectionObserver or on a return visit | **Accept**, it is spec §6.2 / §6.3. The skipped path must show the end state: **M1** |
| 5 | oxlint `only-export-components` on `Button.tsx` | **Accept with N5** (move `buttonClass` to its own file) |
| 6 | Measurements | **Accept.** Note the 0.84 kB headroom in `authPages` for later additions |

---

## 4. Docs done by the advisor

- `docs/specs/05-auth-invites.md` §4.1: amendment note pointing to spec 11 §3 (the `/` row and the signed-out `/today` rule).
- After the fix round: spec 11 §6.5 (S2 `touch-pan-y`; `setArc` instead of DrawSVG).

---

## 5. iPhone-Test (Staging, Safari) – für dich

Zuerst abmelden (Me → Profil → LOG OUT) oder einen privaten Tab öffnen.

1. [ ] `mova-vm-staging.vercel.app` öffnen. Die Startseite erscheint ohne weißes Aufblitzen. Die drei Zeilen „SHOW UP. LOG IT. TOGETHER.“ steigen einmal hoch, und keine Zeile bricht um.
2. [ ] LOG IN ist sichtbar, ohne zu scrollen, auch wenn beide Safari-Leisten groß sind.
3. [ ] LOG IN tippen: Die Login-Seite sieht aus wie immer und beginnt **oben**. Vom linken Rand zurückwischen: Die Startseite ist sofort da, ohne Animation.
4. [ ] Ganz nach unten scrollen und JOIN WITH A CODE tippen: Die Registrierung beginnt **oben**. Zurückwischen: Die Startseite steht oben. In der Rekord-Karte ist „82.5“ **gold**.
5. [ ] „What's inside ↓“ tippen: Die Seite gleitet zu den Karten.
6. [ ] Langsam scrollen: Jede Karte blendet genau einmal ein. Der Ring füllt sich bis 2/3. Die Zahl im Rekord wird gold. Gold gibt es nur dort.
7. [ ] Halte-Demo: gedrückt halten → Haken. Früh loslassen → springt zurück. Kurz tippen → „HOLD TO LOG“ wird hell. Lange drücken → kein iOS-Menü, keine Lupe. Nach gut einer Sekunde ist sie wieder bereit.
8. [ ] Mit dem Daumen **auf der Scheibe** anfangen und nach oben wischen: Die Seite scrollt.
9. [ ] VoiceOver an: Die Überschrift wird **in einem Stück** vorgelesen („Show up. Log it. Together.“). Die Bilder bleiben still. Die Demo heißt „Try hold to log, Taste“. Doppeltippen zeigt nur den Hinweis. Doppeltippen und halten loggt, und VoiceOver sagt „Logged. That's all it takes.“
10. [ ] Einstellungen → Bedienungshilfen → Bewegung → „Bewegung reduzieren“ an, Seite neu laden: Nur Einblenden, nichts bewegt sich, die Demo füllt sich trotzdem. Dann: Seite bis zur Mitte scrollen, die Einstellung **aus**schalten, zurück zu Safari, nach oben scrollen. Die schon gezeigten Karten bleiben sichtbar und blenden nicht noch einmal ein.
11. [ ] Einloggen → Today. Dann vom linken Rand zurückwischen. Schreib mir kurz, was passiert und ob es stört (N6).
12. [ ] Eingeloggt `mova-vm-staging.vercel.app/` öffnen: Today kommt direkt, die Startseite blitzt nie auf.
13. [ ] LOG OUT → du landest auf `/login` wie bisher.
14. [ ] Abgemeldet `…/today` öffnen → Startseite. Abgemeldet `…/crew` öffnen → Login.
15. [ ] Einen Einladungslink als `…/?invite=CODE` öffnen → die Registrierung begrüßt mit dem Namen.
16. [ ] Querformat: lesbar, LOG IN ist durch Scrollen erreichbar.
17. [ ] „Kontrast erhöhen“ an: kein Korn, der Text ist gut lesbar.
18. [ ] Die Blobs: bunte Gruppe neben „MOVA“, eine kleine Menge in der Crew-Karte, unten eine Reihe mit einem leeren „+“-Platz. Das Scrollen bleibt flüssig.
