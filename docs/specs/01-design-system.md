# Spec 01 – Design system (Phase 1)

> Status: **Draft – all §13 questions answered, waiting for final spec approval.** Nothing here is implemented until approved.
> Author: advisor · Date: 2026-12-16 · Sources: PLAN.md §1, §4, §6, §7, §10, §14 · `docs/design/references/*`
> User decisions are listed in **§13** and `docs/decisions.md`. Rejected palettes and fonts are in **Appendix A**.

---

## 1. Goal & scope

**Goal:** One source of truth for how MOVA looks and moves. It covers color, type, spacing, motion, grain, a small set of base components and the signature **hold-to-log** button. All of it is visible and testable on the iPhone at **`/dev/ui`**. Every later phase builds only from these tokens and components.

| In phase 1 | Out of phase 1 (later phase) |
|---|---|
| Final tokens: color, type, spacing, radius, z-index, motion | Light theme (not planned, dark only) |
| Grain layer | Gesture navigation, bottom bar, swipe thresholds (phase 2) |
| Font setup + type styles | Sheet **drag** / swipe-to-dismiss, detents (phase 2) |
| Base components: Button, Card, SheetShell, Stepper + RollingNumber, ProgressRing, Avatar, StatLockup | Vertical drag on numbers (phase 4) |
| HoldToLogButton (full interaction) | Focus Flow screens, rest timer, undo (phase 4) |
| Minimal router with only `/` and `/dev/ui` | Charts, PR celebration, goal-complete celebration (phase 5) |
| `/dev/ui` styleguide page | SplitText headline builds (later, with their screens) |
| CustomEase registration, reduced-motion hook, haptics helper | PWA, theme-color polish (phase 8) |

**Data model changes:** none. **RLS impact:** none. Phase 1 makes no Supabase calls. `/dev/ui` uses only static fake data.

---

## 2. Reference analysis

| # | Image | What I take from it |
|---|---|---|
| 1 | `095031` – calculator keypad (looks like Not Boring Calculator) | **Color:** near-black base (lifted, not pure `#000`) with **visible fine grain**. Three tiers: white for primary content (digits), **mid-grey** for utility keys (C, %, ⌫), **one warm color (amber)** for actions (÷ × − +) and **one second color used once (soft pink, `=`)**. This matches PLAN exactly: one primary plus one sparing accent. **Type:** tall condensed display face for everything. **Surfaces:** no button chrome at all (no fills, borders or shadows), so the type is the button. **Density:** a generous 4×5 grid with large hit areas. **Motion hint:** keys need strong press feedback because they have no visual container. |
| 2 | `095058` – "TAP TO / PLAY WITH NUMBERS / START" | **Scale contrast:** a huge condensed headline set to fill the width (about 4 lines at roughly 0.85 line-height) between **tiny, widely tracked uppercase sans labels**. Pure black, white only, no color. **Layout:** centered and calm, with lots of empty space above and below. **Motion hint:** a title screen that invites a tap, where the letters could build in staggered (PLAN §10.2 "Headlines"). This is our "Start workout" and Wrapped intro language. |
| 3 | `095121` – weather widget "65 / SEATTLE / LIGHT RAIN" | **Lockup:** the big number is exactly as tall as a two-line label stack beside it, and the edges align optically on cap height. **Surface:** a dark grey card that is lighter than the page (elevation through lightness, no shadow). **Hierarchy:** the small label is grey and the value is white. This becomes the **StatLockup** pattern and the reason for `text-box` trimming (§5.4). |

**Summary of direction:** lifted black with grain, white type, grey for utility, huge condensed numbers with tiny tracked labels. Buttons stay almost chromeless, so press feedback has to carry the interaction. **Decided palette: F – Chalk + Medal gold (§3).** It takes ref. 2's pure black-and-white language as the everyday UI: actions are chalk-white shapes, not a hue. The one real color, a medal gold, is kept for records and celebrations (the role of ref. 1's single pink `=`). Earlier orange-based directions are listed in Appendix A.

---

## 3. Color tokens – palette F "Chalk + Medal gold" ✅ decided

> **Decided** by the user on 2026-12-16 (§13 Q1, `docs/decisions.md`). The **gold accent hex may be tuned later.** Tuning is a token-only change within the limits in §3.2.3.
> **Visual reference:** `docs/design/palette-fresh.html`, column F (incl. a Focus Flow screen). How we got here and the rejected options: **Appendix A**.
> ⚠️ **PLAN deviation, needs user confirmation:** PLAN §4.1 ("one strong color") and §4.2 (`--primary` = "one main color") assume a colored primary. In F the primary is a near-white chalk and the gold accent is the only real hue. The proposed PLAN wording is in §13 Q10. PLAN.md itself is not edited until the user confirms.

**Character:** lifting chalk on black iron. Type is the interface, and the only real color is the gold of a record.

### 3.1 Neutrals (warm)

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#0F0E0C` | Page background (under grain). |
| `--surface-1` | `#181715` | Cards, sheets. |
| `--surface-2` | `#21201D` | Secondary buttons, nested cards, stepper buttons, hold-to-log disc. |
| `--surface-3` | `#2B2A26` | Pressed/hover of surface-2, ring tracks, grabber. |
| `--text-hi` | `#F2EEE6` | Primary text, big numbers ("chalk"). |
| `--text-mid` | `#A8A398` | Secondary text, labels, units, "last time" reference. |
| `--text-low` | `#8F8A7F` | Meta and placeholders. **Small text only on `--bg`/`--surface-1`** (see §3.4). |
| `--line` | `rgb(242 238 230 / 0.08)` | Optional hairline borders (cards on bg, separators). Chalk-tinted so it doesn't look cold. |
| `--scrim` | `rgb(0 0 0 / 0.6)` | Sheet backdrop. |
| `--danger` | `#FF4D6D` | Destructive actions only. Re-checked on the warm neutrals and unchanged (§3.2.4). |
| `--danger-bg` | `color-mix(in srgb, var(--danger) 14%, var(--bg))` ≈ `#31171A` | Danger button fill. |
| `--focus` | `var(--primary-text)` (chalk) | Focus-visible ring. 2px with a 3px offset, so a gap of `--bg` always separates it from a chalk-filled button. |

**Why warm neutrals:**
- Chalk next to cool blue-greys looks yellowed and dirty. Warm greys make it read as deliberate bone-white.
- The tilt is tiny (R − B = 3–5 in 8-bit), so everything still reads as black and grey, not brown.
- The background stays lifted above `#000` to avoid OLED smear when scrolling.

Rules: no shadows anywhere (PLAN §4.2), and each nesting level steps up one surface (bg → s1 → s2 → s3). No light theme. Add `color-scheme: dark` so native controls and scrollbars render dark.

### 3.2 Primary + accent

| Token | Value | Use |
|---|---|---|
| `--primary` | `#F2EEE6` (chalk, 40° · 32% · 93%) | **Fills:** the primary button, the completed hold-to-log disc, toggles "on", the "current" bar in a chart |
| `--primary-text` | `#F2EEE6` (same as `--text-hi`) | Strokes and type on dark: ring arcs, the hold-to-log fill ring, icons, the focus ring, the avatar "me" ring |
| `--primary-ink` | `#0F0E0C` (= `--bg`) | Label/icon on a chalk fill |
| `--primary-hover` / `--primary-press` | see §3.3 | Both darken, because chalk cannot get meaningfully lighter |
| `--accent` | `#FFC93C` (medal gold, 43° · 100% · 62%) *(may be tuned later)* | Records and celebrations only (§3.2.2) |
| `--accent-ink` | `#0F0E0C` | Label on a gold fill (the "NEW PR" badge) |
| `--accent-20` | `color-mix(in srgb, var(--accent) 20%, var(--bg))` ≈ `#3F3316` | Celebration glow and backgrounds behind gold type |

`--primary` and `--primary-text` hold the same value but **stay two tokens**. That way a later palette change or a tinted chalk is a token-only change, and code keeps the fill vs. stroke/type distinction.

#### 3.2.1 How actions stand out without hue

In F the primary has the same color as the body text, so **hue cannot mean "press me"**. Hierarchy comes from polarity, shape, size and position instead. These rules are binding for every screen spec:

| # | Signal | Rule |
|---|---|---|
| 1 | **Inverted polarity (fill)** | The primary action is the **only light-filled shape with a dark label**. Everything else is light-on-dark. A chalk fill is ≈ 14× brighter than a `--surface-2` secondary fill (luminance ratio 14.1), so the eye finds it first, even in peripheral vision. |
| 2 | **One per view** | At most **one** chalk-filled button per screen (or per open sheet). Any further action is `secondary` (s2 fill, chalk label) or `ghost`. If a screen seems to need two primary buttons, its spec is wrong. |
| 3 | **Size + place** | The primary action uses size `l` (56px), full width, in the bottom thumb zone. Secondary actions use `m` (48), tertiary ones `s`/ghost. Bigger and lower means more important. |
| 4 | **Action ladder** | primary (chalk fill) → secondary (s2 fill) → ghost (no fill, chalk label) → text action (label **plus** an icon such as › or ↗). Every level differs in shape, not in color. |
| 5 | **Inline links** | Color cannot separate a link from body text, so inline links are **always underlined** (1px, `text-underline-offset: 3px`, `text-decoration-color: var(--text-mid)`, which turns `--text-hi` on hover/press) or carry a trailing icon. No color-only links. |
| 6 | **Selected / current state** | Tabs, the bottom bar, segmented controls and selected rows show selection with **shape plus brightness**: `--text-hi` plus an indicator (s2 pill, 2px bar or dot) vs. `--text-mid` without an indicator. Always paired with `aria-current`/`aria-selected`. `--primary-10/20` are **not** used for selected rows in F, because they coincide with the surface ladder (§3.3). |
| 7 | **Toggles** | On = chalk track with an ink knob, knob on the right. Off = `--surface-3` track with a `--text-mid` knob on the left. The position, not the color, carries the state. |
| 8 | **Emphasised numbers** | There is no "colored number". The key value is `--text-hi` at display size, and everything around it steps down to `--text-mid`/`--text-low`. Emphasis is contrast and size, as in ref. 2/3. |
| 9 | **Hold-to-log** | Its affordance is the disc, the visible track ring, the "LOG" label and the "HOLD TO LOG" helper (§9). The fill ring and the completed flood are chalk. |
| 10 | **Gold is never an action** | No gold buttons, links, nav items, focus rings or toggles. Gold means **"achieved"** (§3.2.2). |
| 11 | **Glare limit** | Chalk fills are only for controls (buttons ≤ 56px tall, the 88px hold disc, toggles, small badges). They never fill cards, sheets, banners or full-bleed areas. Large white areas glare on OLED at night. |

#### 3.2.2 Gold (accent) usage

- **Where:**
  - the "NEW PR" badge (gold fill, `--accent-ink` label)
  - the PR value in gold type on PR cards and the finish summary
  - the goal ring at ≥ 100% (`ProgressRing tone="accent"`)
  - the PR bar or point in a chart
  - the PR / goal-reached celebrations (phase 5)
  - Wrapped highlights
- **Never:** actions (§3.2.1 #10), routine set logging, warnings or errors.
  - Routine logging: hold-to-log completes in chalk. Only when a logged set is a PR does the phase-5 PR moment add gold.
  - Warnings/errors: there is no warning color. Warnings use text plus an icon in `--text-hi`.
- **Budget:** outside celebration screens, at most **one** gold element is visible at a time. Rarity is what makes a PR feel like a medal.

#### 3.2.3 Gold tuning limits (for the "may be tuned later" note)

Any new `--accent` value must:
- stay at hue 38–55° and remain clearly "gold/yellow", not orange
- be ≥ 7:1 as text on `--surface-3` (today 9.35)
- give `--accent-ink` on the gold fill ≥ 7:1 (today 12.6)
- keep ≥ 45° of hue from `--danger` (today 54°)
- keep a luminance ≥ 0.5 (today 0.63), so it stays far from danger's 0.28 for red-green color-blind users

Change only `--accent`, recompute `--accent-20`, and re-run the accent rows of §3.4. No component code changes.

#### 3.2.4 Danger on warm neutrals

`--danger #FF4D6D` (≈ 349°) was re-checked against the warm neutrals and the F palette. **No change needed.**
- **Contrast:** as text it reaches 6.00 / 5.56 / 5.07 on bg / s1 / s2 (AA for small text), and 4.47 on s3 (large text only). On `--danger-bg` (`#31171A`) it reaches **5.14** ✅.
- **Separation:** in F, danger is the **only saturated reddish color** in the UI. Chalk is near-achromatic, and gold is 54° away with much higher luminance (0.63 vs 0.28).
- **Red-green color blindness:** gold stays yellow, chalk stays white, and danger turns into a darker, dull tan. Luminance keeps all three apart.

Treatment rules (the main safeguard, because hue alone fails for red-green color-blind users):
- Only chalk (buttons, the hold disc) and gold (badges) are solid fills. **Danger is never a solid fill:** it is always `--danger-bg` (a dark tint) with `--danger` text.
- Destructive buttons always have an explicit verb label ("Delete workout") plus a trash/close icon. They never rely on color alone.
- Destructive actions always ask for confirmation (or offer undo). That is defined in the feature specs, but it is the rule here.
- Danger never appears in charts, rings or celebrations.
- `/dev/ui` shows a primary button and a danger button side by side, so the difference can be checked on the device.

### 3.3 Derived primary shades

PLAN asks for `--primary-10..90`. These are **opaque mixes toward `--bg`**, not alpha. Opaque mixes keep the same contrast whatever sits underneath and avoid overlap artifacts in charts.

- `--primary-N = color-mix(in srgb, var(--primary) N%, var(--bg))` for N = 10, 20, …, 90. `--primary` itself is the 100 step.
- **In F the ramp is a warm grey scale** (chalk → black):

| Step | ≈ Hex | vs `--bg` | vs `--surface-1` | Allowed use |
|---|---|---|---|---|
| 10 | `#262422` | – | – | Gridlines only. It sits between s2 and s3, so it is **not** a selected-row fill (§3.2.1 #6) |
| 20 | `#3C3B38` | – | – | Gridlines, chart baselines, inactive dots |
| 30 | `#53514D` | 2.44 | 2.26 | Decorative only (below 3:1): chart background bands, the "empty" part of a bar |
| 40 | `#6A6863` | **3.47** ✅ | **3.21** ✅ | **The lowest step for data marks** (bars, lines, points) on bg/s1 |
| 50 | `#817E79` | 4.77 ✅ | 4.42 ✅ | Data marks; also OK on s2 (4.03) |
| 60 | `#97948F` | – | – | Data marks, previous-period series |
| 75 | `#B9B6B0` | – | – | Recent / emphasized bars |
| 100 | `#F2EEE6` | 16.7 ✅ | 15.5 ✅ | The "current" bar or point |

- **Chart rule (F):** data marks use steps **40–100** and sit on `--bg` or `--surface-1` only. Steps 10–30 are for structure (tracks, gridlines, bands), never for information. Gold marks the PR bar/point (one per chart). Older/newer is shown by **brightness**, the current value by **chalk**, a record by **gold**.
- Base tokens: `--primary` (fill), `--primary-text` (type, icons and strokes on dark), `--primary-ink` (label on fill), `--accent`, `--accent-ink`, `--accent-20`.
- **Usage rule:** areas use `--primary`; lines and type on dark use `--primary-text`. They share a value in F, but code keeps the distinction (§3.2). Never fill a large area with chalk (§3.2.1 #11).
- **State tokens.** Hover and press must move away from the label color, so contrast never drops. Chalk carries a dark label but cannot get meaningfully lighter, so **both states darken** (this also reads as "pressed in"):
  - `--primary-hover = color-mix(in srgb, var(--primary) 92%, black)` ≈ `#DFDBD4`: ink ≈ 14.0 ✅
  - `--primary-press = color-mix(in srgb, var(--primary) 85%, black)` ≈ `#CECAC4`: ink 11.8 ✅
- Accent: `--accent-ink = var(--bg)`, and `--accent-20` (§3.2) for glow and backgrounds. No full accent ramp, so the accent stays rare.
- Tailwind's `/opacity` modifiers on primary are **not allowed**. Use the ramp tokens.

### 3.4 WCAG contrast (computed from relative luminance, before grain)

AA needs **4.5:1** for normal text, and **3:1** for large text (≥24px, or ≥18.66px bold) and for UI graphics.

| Foreground \ Background | `--bg` `#0F0E0C` | `--surface-1` `#181715` | `--surface-2` `#21201D` | `--surface-3` `#2B2A26` |
|---|---|---|---|---|
| `--text-hi` = `--primary(-text)` `#F2EEE6` | **16.7** ✅ | 15.5 ✅ | 14.1 ✅ | 12.4 ✅ |
| `--text-mid` `#A8A398` | **7.68** ✅ | 7.12 ✅ | 6.48 ✅ | 5.72 ✅ |
| `--text-low` `#8F8A7F` | **5.61** ✅ | 5.20 ✅ | 4.74 (⚠️ treated as large only, grain margin) | 4.18 ⚠️ large only |
| `--accent` `#FFC93C` | **12.6** ✅ | 11.6 ✅ | 10.6 ✅ | 9.35 ✅ |
| `--danger` `#FF4D6D` | **6.00** ✅ | 5.56 ✅ | 5.07 ✅ | 4.47 ⚠️ large only |
| `--primary-40` `#6A6863` (data mark, needs 3:1) | 3.47 ✅ | 3.21 ✅ | 2.93 ❌ | 2.58 ❌ |
| `--primary-50` `#817E79` (data mark) | 4.77 ✅ | 4.42 ✅ | 4.03 ✅ | 3.55 ✅ |

`--text-low` moves from `#8A857A` (the value in the first F proposal) to **`#8F8A7F`**, because of the stronger grain decided in §13 Q3. At 0.08 the old value would sit at ≈ 4.6 on `--surface-1` under grain, which is too thin. The new value keeps ≈ 5.0 there.

**Labels on fills:**

| Pairing | Ratio |
|---|---|
| `--primary-ink` `#0F0E0C` on chalk (rest / hover / press) | **16.7** / ≈ 14.0 / 11.8 ✅ |
| `--accent-ink` on gold ("NEW PR" badge) | **12.6** ✅ |
| Gold text on `--accent-20` `#3F3316` | 8.06 ✅ |
| `--danger` on `--danger-bg` `#31171A` | **5.14** ✅ |
| Hold-to-log check (ink) on the chalk flood | 16.7 ✅ (graphics need 3:1) |
| `--danger` as a solid fill | **Not allowed** (§3.2.4) |

| Other pairing | Ratio |
|---|---|
| `--focus` (chalk) ring vs `--bg` | 16.7 ✅ (≥ 3:1 non-text). A 3px `--bg` offset separates it from chalk buttons |
| Ring arc / hold fill ring (chalk) vs `--bg` | 16.7 ✅. The track (`--surface-3`) is decorative |
| Primary fill vs secondary fill (`--surface-2`), luminance ratio | 14.1, the main "this is the action" signal (§3.2.1 #1) |

**Grain impact (opacity 0.08, §4):** the layer is grey noise at about 50% mean alpha. It shifts dark areas up by about **+4–5** (8-bit) and chalk down by about −5.
- Recomputed with that shift: chalk on bg ≈ 15.4, ink on chalk ≈ 15.4, `--text-low` on s1 ≈ 5.0, danger on danger-bg ≈ 4.8. Every allowed small-text pairing stays ≥ 4.5.
- Acceptance (§12) checks `--text-low` on `--surface-1` and danger on `--danger-bg` from an iPhone screenshot.

Resulting rules:
- Small `--text-low` text is allowed only on `--bg`/`--surface-1`. On s2/s3, use `--text-mid`.
- Chalk text, numbers, icons and strokes use `--primary-text` or `--text-hi`. `--primary` is for fills only.
- Labels on fills are always `--primary-ink`/`--accent-ink`.
- Small danger text only on bg/s1/s2. On s3, use large text or move the button to a lower surface.
- Disabled controls are exempt from contrast (WCAG), but they still use opacity 0.4, not `--text-low`.

### 3.5 High-contrast & forced colors
- `@media (prefers-contrast: more)`: grain off, `--text-low` → `--text-mid` value, `--line` alpha 0.16.
- `@media (forced-colors: active)`: buttons and cards get a 1px `ButtonText`/`CanvasText` border, so chromeless buttons stay visible.
- In forced colors the chalk-fill vs. secondary distinction is lost (the system paints all buttons alike). The **one-primary-per-view** rule and the size/position ladder (§3.2.1 #2–3) still carry the hierarchy.

---

## 4. Grain texture

| Aspect | Decision |
|---|---|
| Technique | **One fixed full-screen layer** (`position: fixed; inset: 0; pointer-events: none`) with an **SVG `feTurbulence` noise tile as a `background-image` data URI**. It is rasterized once by the browser and then just tiled, so it costs the same as a PNG. Do **not** apply an SVG `filter:` to DOM elements, because that re-renders on every paint. |
| Noise parameters | `type="fractalNoise"`, `baseFrequency≈0.8`, `numOctaves=3`, `stitchTiles="stitch"`, desaturated (`feColorMatrix saturate 0`). Tile 160×160 CSS px. Tune `baseFrequency` (0.6–1.0) in `/dev/ui` so it reads like ref. 1 at 3× DPR. |
| Opacity | Token `--grain-opacity: 0.08` *(**decided**, §13 Q3: "a little stronger than 0.06, but not too much")*. Why 0.08 and not higher: it is one step (+33%) above the first proposal, so the grain clearly reads at arm's length on the warm black. At 0.10 and above, the noise starts to visibly speckle chalk text and the 12–13px labels, and `--text-low` on `--surface-1` would drop toward 4.5 (contrast impact: §3.4 "Grain impact"). `/dev/ui` keeps the slider for one last on-device check. Changing the value is a token-only change that needs the user's OK. |
| Color | Neutral grey noise (`saturate 0`), unchanged for palette F. At 0.08 it lifts all channels equally by ≈ +4–5, so the warm tilt of the neutrals survives. A chalk-tinted noise was considered and is not needed. |
| Placement | **On top of everything** (z-index `--z-grain`, the top value), so cards, sheets and buttons get the same grain, as in ref. 1. *(**decided**, §13 Q3)* |
| Blend mode | **None.** `mix-blend-mode` on a full-screen layer forces the whole page beneath it to re-composite every frame of every animation, which is expensive on iOS. Normal alpha compositing is enough. |
| Static vs. shifting | **Static.** Shifting grain is constant full-screen work that drains battery and adds idle motion, which goes against "calm" and reduced-motion. If we ever want "alive" grain, it belongs only inside a bounded celebration moment such as Wrapped, never globally. |
| Performance | The layer gets its own compositing layer (`will-change: transform` or `translateZ(0)`). No `backdrop-filter` anywhere in the app. Acceptance: Safari Web Inspector shows **no repaint of the grain layer** while scrolling or during hold-to-log. |
| Accessibility | Hidden under `prefers-contrast: more`. `aria-hidden`, and it never captures pointer events. |
| Safari 26 toolbar tint | The layer has **no background-color** (image only), so Safari's toolbar tint keeps sampling `--bg`. Verify on device. |

---

## 5. Typography

### 5.1 Text font: **Plus Jakarta Sans Variable** ✅ decided *(§13 Q2)*

| Aspect | Value |
|---|---|
| Package | **`@fontsource-variable/plus-jakarta-sans`** (OFL-1.1, self-hosted) |
| CSS family | `'Plus Jakarta Sans Variable'`, fallback stack `system-ui, -apple-system, sans-serif` |
| Files | Latin subset only (`plus-jakarta-sans-latin-wght-normal.woff2`, 27.3 kB). It covers ä ö ü ß. `latin-ext` (21.7 kB) is not needed for the English UI. No italic. |
| Weights | Variable 200–800. MOVA uses **400 / 500 / 600** only |
| Tabular figures | ✅ **Verified** on the actual Fontsource latin woff2 (fontkit): the font exposes `tnum`, and with it all digits have an equal advance of 600 units (UPM 1000, so 0.6em) |
| Character | Geometric-humanist and slightly wide. It is the warm counterpart to condensed Bebas and to the warm chalk palette, while staying quiet at UI sizes |

Why the user's pick works for MOVA:
- It is the **warmest match for palette F**. Its round, open shapes make small labels feel friendly next to the hard, condensed Bebas numbers. Inter would be more neutral, but also more generic.
- Its tabular figures are verified, so the hard requirement for stats is met.
- It is the **smallest file** of the three candidates.

Costs and how they are handled:
- **Wider letters:** uppercase tracked labels get long, so the label tracking is reduced (§5.3).
- **A slightly lower x-height than Inter:** the smallest sizes stay as they are (`label-s` 12px is the floor). Small `--text-low` text remains limited to `--bg`/`--surface-1` (§3.4).
- **Stylistic alternates (sharp/swirl sets) are not used.** Default glyphs only, no `ss*` features.
- **`case` (case-sensitive forms):** kept in the label styles. If the font lacks the feature, the setting is harmlessly ignored.

Candidates that were not chosen (Inter, Geist) are listed in Appendix A.

### 5.2 Rules
- **Bebas Neue:** uppercase only, display only, **minimum 24px**. Never for running text, inputs or labels under 24px (PLAN §4.4). It has one weight (400), so never synthesize bold (`font-synthesis: none`).
- **Plus Jakarta Sans:** weights 400 / 500 / 600 only, default glyphs (no stylistic sets). Inputs are **≥16px** (iOS Safari zooms on smaller inputs).
- Small uppercase labels (ref. 2 "TAP TO") use Plus Jakarta Sans with positive tracking and `font-feature-settings: 'case'`.
- Headings use `text-wrap: balance`.
- Rem base: 16px. Mobile sizes are fixed (the desktop layout is a centered column, §6.3), so no fluid clamp is needed.

### 5.3 Type scale (implemented as `type-*` utilities, each setting family, size, line-height, tracking, weight, case and numerals)

| Style | Font | Size px (rem) | Line-height | Tracking | Weight | Case | Use |
|---|---|---|---|---|---|---|---|
| `display-hero` | Bebas | 144 (9) | 0.82 | −0.01em | 400 | UPPER | Single hero number (≤ 3 glyphs at 390px width), Wrapped |
| `display-xl` | Bebas | 96 (6) | 0.85 | −0.005em | 400 | UPPER | Stepper value, big stats, exercise name (short) |
| `display-l` | Bebas | 64 (4) | 0.88 | 0 | 400 | UPPER | Screen titles, StatLockup number |
| `display-m` | Bebas | 44 (2.75) | 0.92 | 0.005em | 400 | UPPER | Section headlines |
| `display-s` | Bebas | 32 (2) | 0.95 | 0.01em | 400 | UPPER | Card headline, hold-to-log "LOG" |
| `display-xs` | Bebas | 24 (1.5) | 1 | 0.02em | 400 | UPPER | **Bebas minimum.** Lockup values, small stats |
| `title-l` | Jakarta | 28 (1.75) | 32 | −0.02em | 600 | Sentence | Rare: long titles that would break Bebas |
| `title-m` | Jakarta | 22 (1.375) | 28 | −0.015em | 600 | Sentence | Sheet title |
| `title-s` | Jakarta | 18 (1.125) | 24 | −0.01em | 600 | Sentence | Card title, list item title |
| `body-l` | Jakarta | 17 (1.0625) | 24 | −0.01em | 400 | Sentence | Main body, inputs |
| `body-m` | Jakarta | 15 (0.9375) | 22 | −0.005em | 400 | Sentence | Default secondary body |
| `body-s` | Jakarta | 13 (0.8125) | 18 | 0 | 400 | Sentence | Meta, helper text |
| `label` | Jakarta | 13 (0.8125) | 16 | **+0.04em** | 600 | UPPER | Field labels, units ("KG"), helper "HOLD TO LOG" |
| `label-s` | Jakarta | 12 (0.75) | 16 | **+0.06em** | 600 | UPPER | Tiny tags, chart axis (smallest size in the app) |
| `button` | Jakarta | 15 (0.9375) | 20 | **+0.03em** | 600 | UPPER | All button labels |

"Jakarta" = Plus Jakarta Sans Variable.

**Tracking adjustment** (bold values, each −0.01 to −0.02em compared with the first draft, which was tuned for Inter):
- Plus Jakarta Sans capitals are wider than Inter's. With the old tracking, uppercase labels such as "HOLD TO LOG" or "LAST TIME" would run noticeably longer. That matters in the 2-column stat tiles and the stepper cards at 390px, where a label must stay on one line.
- Uppercase still needs *positive* tracking to stay legible, so it is reduced, not removed.
- Sentence-case styles keep their values, because their negative tracking is optical and per-size.
- The final check is on device in `/dev/ui` §2: no `label` in the demo screens may wrap at 390px.

### 5.4 Optical alignment
- All `display-*` styles get `text-box: trim-both cap alphabetic` (supported in Safari 18.2+ and Chromium; Firefox ignores it harmlessly). This trims Bebas's large built-in vertical space, so big numbers align to cap height. That is what ref. 3's lockup needs, and it also centers Bebas correctly inside buttons and discs.
- Any animation that measures text (SplitText, rolling digits, Flip) starts only after `document.fonts.ready`. Otherwise it measures the fallback font.

### 5.5 Numerals
- **`tabular-nums` on every number that is data:** weights, reps, set counters ("2 / 4"), timers, counts, percentages, stats, chart labels. All `display-*` styles enable it by default.
- **Bebas check:** `/dev/ui` shows a "digit width test" (0–9 cycling). If Bebas digits shift width (no `tnum` support), `RollingNumber` puts each digit in a fixed slot whose width is the measured width of `0`. This is required either way for the roll animation.
- Typography: true minus `−` (U+2212) for negative deltas, `×` (U+00D7) for "4 × 10", a thin space before units in running text ("80 kg"). Big displays show the unit as a separate `label` ("KG") baseline-aligned to the number.
- Weight formatting: show a decimal only when it is not an integer ("80", "82.5"). Decimal separator: **"."** *(**decided**, §13 Q8)*. Round to step precision to avoid float artifacts (82.49999).

---

## 6. Spacing, radius, layout, safe area, touch targets

### 6.1 Spacing
- **4px grid.** Keep Tailwind v4's default `--spacing: 0.25rem`, so `p-4` = 16px and so on. No custom spacing scale.
- Named layout tokens:

| Token | Value | Use |
|---|---|---|
| `--page-x` | 20px | Horizontal page padding |
| `--section-gap` | 32px | Between page sections |
| `--stack-gap` | 12px | Between cards in a list / tiles in a grid |
| `--card-pad` | 20px (compact 16px) | Card inner padding |

### 6.2 Radius

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 6px | Small bars, tags |
| `--radius-s` | 10px | Small buttons, chips |
| `--radius-m` | 16px | Buttons (m/l), inputs *(**decided:** rounded rectangle, §13 Q9)* |
| `--radius-l` | 24px | Cards |
| `--radius-xl` | 32px | Sheet top corners |
| `--radius-full` | 9999px | Icon buttons, avatars, hold-to-log |

**Concentric rule:** inner radius = outer radius − padding (a card at 24 with 16 padding means inner elements are 8).
Tailwind's default radius and color scales are **reset** (`--radius-*: initial`, `--color-*: initial`) so only MOVA tokens exist. The coder verifies that `transparent`/`current` still work.

### 6.3 Layout grid
- Mobile: a single column with a `--page-x` gutter. Stat tiles use a 2-column grid with a `--stack-gap` gutter.
- Desktop (≥ 768px): the app is a **centered column, max-width 480px**, on `--bg`. That is enough for "works well". A real desktop layout is out of scope.
- **Thumb zone:** primary actions (hold-to-log, main CTA) sit in the bottom third of the screen.

### 6.4 Safe area (iPhone)
- `viewport-fit=cover` is already in `index.html`. Add `<meta name="color-scheme" content="dark">`.
- Use `100dvh` for full-height screens. `html`/`body` background is `--bg`, so overscroll bounce shows the same color.
- Utilities (`@utility`):
  - `pt-safe` = `max(env(safe-area-inset-top), 12px)`
  - `pb-safe` = `max(env(safe-area-inset-bottom), 16px)`
  - `px-safe` = `max(env(safe-area-inset-left/right), var(--page-x))` (needed in landscape)
- Bottom-anchored primary actions: `bottom = env(safe-area-inset-bottom) + 16px` (at least 24px).
- Global: `-webkit-tap-highlight-color: transparent` (we draw our own press states), `-webkit-text-size-adjust: 100%`, and `touch-action: manipulation` on interactive elements.

### 6.5 Touch targets
- **Minimum 48×48px** (PLAN §7.2, above Apple's 44). At least 8px between adjacent targets.
- Visually smaller elements (icon-only 40px, small buttons) extend their hit area to 48 with an invisible pseudo-element.
- Workout-critical targets: stepper ± 56px, main CTA height 56px, hold-to-log 112px hit area.

### 6.6 Z-index tokens
`--z-base: 0` · `--z-sticky: 10` · `--z-nav: 20` · `--z-sheet: 40` · `--z-toast: 50` · `--z-grain: 100`

---

## 7. Motion tokens

### 7.1 Durations (`motion.ts` in seconds, `tokens.css` in ms, kept in sync)

| Token | Value | Use |
|---|---|---|
| `press` | 100ms | Press-in feedback (scale down) |
| `fast` | 160ms | Release, small fades, color changes, digit roll, reduced-motion crossfades |
| `base` | 240ms | State changes, crossfades, small popovers |
| `slow` | 400ms | Sheet enter, page transitions |
| `exit` | 280ms | Sheet/page exit (≈ 0.7 × slow, because exits are faster than entries) |
| `emphasis` | 600ms | Signature moments: completion sequence, goal-ring fill on mount |
| `hold` | 700ms | Hold-to-log duration *(**decided**, §13 Q4)* |
| `stagger` | 40ms | Between items in a group entrance (keep 30–60ms, non-uniform allowed) |

Rule: UI stays at ≤ 300ms. Only sheets, page transitions and signature moments go above that.

### 7.2 Eases (identical curve in CSS and GSAP)

| Name | CSS | GSAP | Use |
|---|---|---|---|
| `snappy` | `cubic-bezier(0.23, 1, 0.32, 1)` | `CustomEase.create('snappy', '0.23,1,0.32,1')` | Default. Enter, press, release, anything responding to the user |
| `soft` | `cubic-bezier(0.65, 0, 0.35, 1)` | `CustomEase.create('soft', '0.65,0,0.35,1')` | On-screen movement/morph between two states (reset, reorder) |
| `bouncy` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | `CustomEase.create('bouncy', '0.34,1.56,0.64,1')` | Settle with overshoot: completion, celebrations. **Never** on frequent UI |
| `drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | `CustomEase.create('drawer', '0.32,0.72,0,1')` | Sheets, page swipes settling (iOS-like) |
| `linear` | `linear` | `'none'` | Hold fill, timers, spinners (progress = time) |

- **Never `ease-in`** for UI. Hover color uses CSS `ease` at `fast`.
- `CustomEase` is free and is registered in `gsap.ts`. The named eases are created once in `motion.ts`, and components reference them by name (`ease: 'snappy'`).
- **Asymmetry rule:** where the user is deciding, motion is slow or deliberate (hold: 700ms linear). Where the system responds, it is fast (release: 160–200ms snappy). Press-in is faster than release-out.

### 7.3 Reduced-motion strategy
- `useReducedMotion()` hook (in `src/animations/`) subscribes to the media query, so changing the iOS setting mid-session is respected. GSAP code may alternatively use `gsap.matchMedia()` inside `useGSAP`.
- **Under reduce:** remove translate, scale, rotate, morph, bounce and stagger. **Keep** opacity and color changes (≤ `fast`). **Keep** progress indicators that represent time or quantity (the hold ring still fills, because it is information, not travel), but draw them instantly on mount.
- CSS: transform transitions are removed inside `@media (prefers-reduced-motion: reduce)`, and press feedback falls back to a color change.
- Every component section below lists its reduced fallback.
- `/dev/ui` has a **slow-mo toggle** (`gsap.globalTimeline.timeScale(0.25)`, GSAP only) for frame-level review.

---

## 8. Base components

General rules for all components: they use only tokens, are built on a `<button>`/native element where possible, have a `:focus-visible` ring (2px `--focus`, offset 3px, never on mouse click), gate hover behind `@media (hover: hover) and (pointer: fine)`, and use CSS transitions for simple press/hover (interruptible, run on the compositor). GSAP is used only for timelines.

**iOS `:active` caveat:** iOS Safari applies `:active` only when a touch listener exists. `main.tsx` registers **one passive no-op `touchstart` listener on `document`**.

### 8.1 Button

**Anatomy:** container · optional leading icon (20px) · label (`type-button`) · loading spinner (replaces the label, width locked).

| Size | Height | Padding-x | Radius | Hit area |
|---|---|---|---|---|
| `l` | 56 | 24 | `--radius-m` | 56 |
| `m` (default) | 48 | 20 | `--radius-m` | 48 |
| `s` | 40 | 16 | `--radius-s` | 48 (pseudo-element) |
| `icon` | 48 or 56 square | – | `--radius-full` | ≥ 48 |

| Variant | Rest | Hover (fine pointer) | Pressed | Text |
|---|---|---|---|---|
| `primary` | `--primary` | `--primary-hover` | `--primary-press` | `--primary-ink` |
| `secondary` | `--surface-2` | `--surface-3` | `--surface-3` | `--text-hi` |
| `ghost` | transparent | `--surface-1` | `--surface-2` | `--text-hi` |
| `danger` | `--danger-bg` | `color-mix(danger 20%, bg)` | same + scale | `--danger` (always with an icon and an explicit verb; never a solid danger fill, see §3.2.4) |

**Hierarchy without hue (palette F, §3.2.1):** at most **one** `primary` button per view, and it uses size `l` in the thumb zone. `secondary`/`ghost` handle everything else. Inline text actions are underlined or carry an icon. The component itself cannot enforce "one per view", so `/dev/ui` demos and code review check it.

**States:** default · hover · pressed · focus-visible · disabled (opacity 0.4, `aria-disabled`, no press) · loading (`aria-busy`, label hidden at opacity 0 so the width stays, spinner centered).

**Press feedback:**
- Press: `transform: scale(0.97)`, **`press` 100ms `snappy`**.
- Release: back to 1, **`fast` 160ms `snappy`**.
- Background color changes at `fast` `ease`.
- Spinner: a 20px ring with a 25% arc rotating 700ms linear. Under reduced motion it is static and pulses opacity 1↔0.5 over 1.2s.

**Reduced:** no scale. The pressed color is the only feedback.

### 8.2 Card / Surface

**Anatomy:** container · optional header (`title-s` + `label`) · content.

- Tokens: `--surface-1` (nested: `--surface-2`), `--radius-l`, `--card-pad`, optional `--line` 1px border when a card sits directly on `--bg` and needs separation.
- Variants:
  - `static`
  - `pressable`: a real `<button>`/link. Press `scale(0.98)` at `press`/`fast` snappy, and the background moves one surface step up.
- No shadows.
- Reduced: no scale, color step only.

### 8.3 SheetShell (visual + button open/close only; drag is phase 2)

**Anatomy:** scrim (`--scrim`) · panel (`--surface-1`, top corners `--radius-xl`) · grabber (36×5, `--radius-full`, `--text-low` color, 8px from top, decorative) · header (title `title-m` left, close icon-button 48 ghost right) · scrollable body (`overscroll-behavior: contain`) · bottom padding `pb-safe`.

- Max height: `calc(100dvh - env(safe-area-inset-top) - 12px)`.
- Built on **native `<dialog>` + `showModal()`**, which gives focus trap, inert background and Esc for free. The `cancel` event is intercepted so the exit animation runs before `close()`. Focus returns to the trigger. `aria-labelledby` points to the title.
- Motion tokens (used by `/dev/ui` now and by phase 2 later):

| Moment | Properties | Duration | Ease |
|---|---|---|---|
| Open | panel `translateY(100%)` → 0 · scrim opacity 0 → 1 | `slow` 400ms | `drawer` (panel), `snappy` (scrim) |
| Close | panel 0 → `translateY(100%)` · scrim → 0 | `exit` 280ms | `drawer` |
| Reduced | panel and scrim opacity only, no translate | `fast` 160ms | `snappy` |

Content is interactive immediately on open. Nothing waits for the animation.

### 8.4 Stepper + RollingNumber

**Anatomy:** label (`label`, `--text-mid`, e.g. "WEIGHT") · row: [− button] value (`display-xl`, `--text-hi`, tabular) + unit (`label`, `--text-mid`, baseline-aligned) [+ button].
The ± buttons are `secondary` `icon` 56px with a 24px icon.

- Props: `value`, `step` (weight 2.5, reps 1), `min` (0), `max` (weight 999.5 / reps 999), `unit`, `label`, `onChange`.
- **Semantics:** the value element has `role="spinbutton"` with `aria-valuenow`/`min`/`max` and `aria-valuetext` ("82.5 kilograms"). ↑/↓ = ±step, PageUp/PageDown = ±10×step, Home/End = min/max. The buttons are labelled "Decrease weight by 2.5 kilograms".
- **States:** default · at min (− disabled) · at max (+ disabled) · disabled (whole group).

**Roll animation (RollingNumber):**
- Only changed digits animate.
- On an increase, the old digit moves `yPercent: 0 → −40`, opacity 1 → 0, and the new digit moves `yPercent: 40 → 0`, opacity 0 → 1. A decrease is mirrored.
- Timing: `fast` 160ms `snappy`, no stagger.
- Each digit sits in a fixed-width slot (§5.5) with `overflow: clip` on the line box.
- **Interrupt:** a new change during the roll jumps the running tween to its end, then starts the new one, so it never lags behind rapid taps.
- **Length change** (80 → 82.5): the group re-centers without animation. The digit roll carries the feedback.
- Reduced: instant swap, no opacity tween.
- Out of scope: vertical drag on the number and auto-repeat on long-press (phase 4).

### 8.5 ProgressRing

**Anatomy:** SVG track circle · fill arc (round caps, starts at 12 o'clock, clockwise) · center slot (children, e.g. "2/3" in `display-m`).

| Size | Diameter | Stroke |
|---|---|---|
| `s` | 40 | 4 |
| `m` | 120 | 10 |
| `l` | 220 | 16 |

- Tokens: track `--surface-3`, arc `--primary-text` (chalk; a stroke on dark, §3.3 usage rule), or `--accent` (gold) via a `tone` prop. Phase 5 switches to gold only when the goal is reached (≥ 100%), never for partial progress (§3.2.2).
- `value` 0–1+. Values above 1 are drawn as 1, and the center label shows the real value. At exactly 0 the fill is hidden (a round cap would otherwise render a dot).
- Animation (DrawSVG):
  - Mount: 0 → value, `emphasis` 600ms `snappy`, delay 100ms.
  - Value change: previous → new, `slow` 400ms `snappy`.
- a11y: `role="progressbar"`, `aria-valuenow`/`aria-valuemax`, `aria-valuetext` provided by the caller ("2 of 3 workouts this week").
- Reduced: set instantly, no draw.

### 8.6 Avatar (Blobatar wrapper)

**Anatomy:** circular container (`--surface-2`, `--radius-full`, overflow clip) · blobatar (`background={false}`, so our surface is the backdrop) · optional "me/active" ring (2px `--primary-text` outline, 2px offset).

| Size | xs | s | m | l | xl |
|---|---|---|---|---|---|
| px | 24 | 32 | 40 | 56 | 96 |

- Seed = `username` (PLAN §9). Use **static (`<img>`) mode** by default. `animate="always"` only at `xl` on a single profile header, and blobatar itself goes static under reduced motion.
- Package: add **`@blobatar/react`** (official home; `blobatar/react` is a deprecated alias with identical output).
- a11y: decorative (`alt=""`) when the name is shown next to it; otherwise `title`/`alt` = display name.
- Edge: an empty or missing username renders a plain `--surface-3` circle.
- Blobatar hues: **natural per-name colors, generated by blobatar itself** *(**decided**, §13 Q7)*. In palette F the blobs are the only everyday color on the Crew screen, which helps tell friends apart. Avatars never carry state, so a yellowish or reddish blob cannot be mistaken for PR gold or danger. Gold and danger always come with a label or icon.
- The "me/active" ring is chalk (`--primary-text`), never gold.

### 8.7 StatLockup (pattern from ref. 3)

**Anatomy:** a number (`display-l`, `--text-hi`) next to a two-line stack: label (`label`, `--text-mid`) over value (`display-xs`, `--text-hi`).
- The number's trimmed cap height equals the stack height (via `text-box` trim). Gap: 12px.
- Static component, no animation in phase 1. The number may use RollingNumber later.

---

## 9. Hold-to-log button (signature interaction)

### 9.1 Purpose
Log a set with **one deliberate gesture** that cannot fire accidentally from a sweaty palm or a mis-tap, and make it feel rewarding. Together with pre-filled values it gives "log a set in max. 2 interactions" (PLAN §7.2).

### 9.2 Geometry (SVG `viewBox 0 0 112 112`, rendered at 112×112 CSS px)

| Part | Spec |
|---|---|
| Hit area | 112×112 (the whole element is the `<button>`) |
| Disc | Circle, 88px diameter (r 44, center 56/56). Fill `--surface-2` at rest |
| Track ring | r 52, stroke 4, `--surface-3`, always visible so the user sees there is something to fill |
| Fill ring | **`<path>`** from 12 o'clock, clockwise: `M56,4 A52,52 0 1,1 56,108 A52,52 0 1,1 56,4`. Stroke 4, `--primary-text` (bright stroke on dark), round caps. DrawSVG `0% 0%` at rest |
| Check | Target shape for the morph: `M38,57 L51,70 L75,44`. Stroke 7, round caps/joins, `--primary-ink` (`#0F0E0C` on the chalk flood: 16.7:1, far above the 3:1 needed for graphics) |
| Label | "LOG", `display-s` (32px), `--text-hi`, centered on the disc |
| Helper | Below the button, 12px gap: "HOLD TO LOG" in `label`, `--text-mid` |

Placement (decided in phase 4): bottom third of the screen, `bottom = safe-area + 16px` at minimum.

### 9.3 State machine
`idle → holding → (complete) → completing → done → (reset) → idle`
`holding → (release / cancel) → releasing → idle`
Any state may become `disabled`. The state is exposed as `data-state` for styling and tests.

### 9.4 Timeline

**A. Press (pointerdown, primary pointer only)**

| t | Property | From → To | Duration | Ease |
|---|---|---|---|---|
| 0 | scale | 1 → 0.96 | `press` 100ms | `snappy` |
| 100ms | scale | 0.96 → 0.92 (slow "squeeze" builds tension) | remaining hold (600ms) | `linear` |
| 0 | disc fill | `--surface-2` → `--surface-3` | 100ms | `snappy` |
| 0 | fill ring DrawSVG | current progress → `0% 100%` | `(1 − progress) × hold` (700ms from 0) | `linear` |

**B. Release before complete (pointerup / cancel)**

| Property | To | Duration | Ease |
|---|---|---|---|
| fill ring DrawSVG | → `0% 0%` | **200ms** | `snappy` |
| scale | → 1 | 200ms | `snappy` |
| disc fill | → `--surface-2` | `fast` 160ms | `snappy` |

- **Re-press during snap-back** continues from the current progress (interruptible, no restart from zero).
- **Tap hint:** if the release happens at < 25% progress, it was a tap. The helper text turns `--text-hi` for 1.2s and the ring does a small nudge (draws to 15% in 160ms, then back in 200ms, both `snappy`). No shake, because it is not an error.

**C. Completion (progress reaches 100%)**
`onComplete` fires **at t = 0**. Data logging never waits for the animation.

| t | Property | From → To | Duration | Ease |
|---|---|---|---|---|
| 0 | label "LOG" | opacity 1 → 0, blur 0 → 2px, scale 1 → 0.9 | 120ms | `snappy` |
| 0 | disc fill | → `--primary` | `fast` 160ms | `snappy` |
| 0 | fill ring → check | **MorphSVG** ring path → check path · stroke `--primary-text` → `--primary-ink` · stroke-width 4 → 7 | 360ms | `snappy` |
| 0 | scale | 0.92 → 1.06 | 180ms | `snappy` |
| 180ms | scale | 1.06 → 1 (overshoots slightly below, then settles) | 320ms | `bouncy` |
| 0 | haptic | `haptics.success()` (see 9.6) | – | – |
| 0 | live region | announces "Set logged" (caller may pass richer text) | – | – |

Total ≈ 500ms (≤ `emphasis`). The state is then `done`, and the check stays until the caller resets.

**Color (palette F):** routine completion is **chalk only**: a chalk flood with an ink check. Gold is **not** used here, because logging a set is routine and happens dozens of times per workout. If the caller knows the logged set is a PR (phase 5), the separate PR moment adds gold *after* this sequence (e.g. a gold "NEW PR" badge). The hold button itself never turns gold (§3.2.2).

- **Morph quality gate:** the reviewer checks the morph at 0.25× slow-mo. If the ring-to-check morph looks messy after tuning `shapeIndex`, the **fallback** is: the ring fades out (120ms) while the check draws in with DrawSVG 0 → 100% (240ms, `snappy`). Same timing envelope.

**D. Reset (caller calls `reset()`, e.g. the next set becomes active)**
- Check opacity → 0 (`fast`).
- Disc → `--surface-2` (`base` 240ms `soft`).
- The path is set back to the ring shape with DrawSVG `0% 0%` while invisible.
- Label fades in (`fast`, delay 80ms).
- `/dev/ui` auto-resets 1.2s after completion.

### 9.5 Input handling & edge cases

| Case | Behavior |
|---|---|
| Second finger / pointer | Ignored. Only the first `pointerId` counts (no cancel) |
| Finger moves > 10px from start | Cancel (user is scrolling/swiping), same as release (B) |
| `pointercancel`, `visibilitychange` hidden, window `blur` | Cancel (B) |
| iOS long-press side effects | `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`, `touch-action: none` on the button, `contextmenu` `preventDefault`. No text selection, loupe or "Save image" |
| Pointer capture | `setPointerCapture` on press, so leaving the bounds does not cancel (only movement > 10px does) |
| Press during `completing`/`done` | Ignored until reset |
| Becomes `disabled` mid-hold | Cancel (B), then disabled look: opacity 0.4, ring track only |
| Unmount mid-hold | All tweens killed (`useGSAP` cleanup), no `onComplete` |
| Tab in background during hold | Cancelled by `visibilitychange`, so GSAP's lag smoothing can never "complete" a hold in the background |
| Font not loaded yet | The label renders in the fallback font; no measuring is involved, so this is safe |

### 9.6 Haptics (iOS limits)
- **iOS Safari has no Vibration API.** The known workaround (programmatically clicking a `<label>` for an `<input type="checkbox" switch>`) is unofficial, reportedly **patched in iOS 26.5**, and may require user activation, which we do not have at completion time (completion fires from a timer, not a user event). **We do not use it.**
- `src/lib/haptics.ts`: `success()` calls `navigator.vibrate?.(12)` when available (Android), otherwise does nothing. Feedback on iOS is **fully visual plus motion**, which is why the completion has to be strong.

### 9.7 Keyboard & screen reader (button alternative)
- It is a real `<button type="button">` with `aria-label="Log set"` (the caller may pass "Log set 2 of 4") and `aria-describedby` pointing to the helper plus visually hidden text: "Press and hold to log. With a keyboard, press Enter."
- **Enter/Space** (non-repeat keydown): **logs immediately**. The ring fills in `fast` 160ms `snappy`, then the full completion (C) plays. The key is deliberate, so no hold is needed.
- **Clicks with `event.detail === 0`** (keyboard/AT-synthesized) are treated the same. Pointer clicks (`detail ≥ 1`) are ignored, because the hold logic handles pointers.
- **VoiceOver on iOS:** double-tap-and-hold passes a real long-press through, so the hold works. Whether a plain VoiceOver double-tap arrives as a synthesized click or as a short pointer tap is **verified on device** (acceptance §12). If it arrives as a tap, users rely on the hold passthrough or on tap mode.
- **`mode: 'hold' | 'tap'` prop:** in tap mode a single tap completes (press feedback + C). A user setting "Tap to log instead of hold" is the visible gesture alternative. **Hold stays the default** *(**decided**, §13 Q5; the settings UI comes in a later phase)*. `/dev/ui` has a toggle.
- Live region announces completion. Focus stays on the button.

### 9.8 Reduced motion

| Phase | Reduced behavior |
|---|---|
| Press | No scale. Disc color → `--surface-3` (`fast`) |
| Hold | Ring **still fills linearly** (it is the time indicator, not spatial motion) |
| Release | Ring and disc reset **instantly** |
| Completion | No morph, no scale, no blur. Ring and label crossfade out while a static check crossfades in (opacity, `fast` 160ms), and the disc turns `--primary` (`fast`) |
| Reset | Opacity/color only, `fast` |

---

## 10. Styleguide page `/dev/ui`

**Reached by:** typing the URL `/dev/ui`. It is **always deployed but unlisted** (no link in the app UI, lazy-loaded chunk, so the main bundle does not grow) *(**decided**, §13 Q6)*. This lets the user test on the iPhone from the Vercel deploy without a LAN dev server. It contains no user data and no Supabase calls. The existing `vercel.json` rewrite makes a reload on `/dev/ui` work.

**User flow:** open `/dev/ui` → a sticky mini index of section links at the top → scroll through sections → interact with every component → change the palette, grain and slow-mo in a dev toolbar.

**Dev toolbar** (sticky, `pt-safe`). Toolbar settings are **not persisted** and only affect this page session:
- **Palette switcher: F (default, decided)**, plus the two other fresh finalists **D** (Citron + Iris) and **E** (Ultraviolet + Mint) from Appendix A, kept only as an on-device sanity check. It swaps `--primary`, `--primary-text`, `--primary-ink`, `--accent`, `--accent-ink`, the hover/press tokens **and the neutrals** on `:root`, because D/E use the cool neutrals of Appendix A. The derived shades follow automatically because they are `color-mix` of `--primary`. The orange-era options 0/A/B/C are dropped from the switcher (they would also need their own danger rules). They remain viewable in the static `docs/design/palette-preview.html`.
- **Gold tuner:** a hex input for `--accent` (default `#FFC93C`). It shows the live WCAG ratios of the accent on `--bg`/`--surface-3` and of `--accent-ink` on it, plus a pass/fail check against the tuning limits in §3.2.3. This is how the "gold may be tuned later" decision gets made on the iPhone.
- Grain opacity slider (0–0.15, default 0.08) + on/off
- `baseFrequency` select (0.6 / 0.8 / 1.0)
- Slow-mo 0.25× toggle (GSAP only)
- Live indicator for `prefers-reduced-motion` and `prefers-contrast`

**Sections:**
1. **Colors:** swatches for every token with name, hex and contrast vs `--bg` (from the §3.4 table), the primary 10–90 ramp (marking 10–30 as "structure only"), a primary + accent pairing preview (button, ring at 100% in accent, a PR badge), the **primary vs. danger button side by side**, and an **action-ladder demo** for §3.2.1 (primary / secondary / ghost / underlined inline link / selected tab / toggle on/off, all on one screen).
2. **Typography:** every `type-*` style with name, size and sample text; a Bebas **digit width test** (0–9 cycling); a text-box trim demo.
3. **Spacing & radius:** visual scales, plus the concentric-radius example.
4. **Motion:** one demo per ease (a dot travelling and a replay button) and per duration; the press/release asymmetry demo.
5. **Buttons:** all variants × sizes × states (including disabled, loading).
6. **Cards:** static, pressable, nested.
7. **Sheet:** open button → SheetShell with sample content; close via button, Esc and scrim tap.
8. **Stepper:** weight (step 2.5) and reps (step 1), with min/max reachable.
9. **ProgressRing:** s/m/l, buttons 0 / 33 / 66 / 100 / 120 %, accent tone.
10. **Avatars:** all sizes, 8 sample usernames, the "me" ring, the empty-username fallback.
11. **StatLockup:** the ref. 3 recreation ("65 / KG / BENCH").
12. **Hold-to-log:** the large demo, a hold/tap mode toggle, and an event log ("completed", "cancelled at 43%", "tap hint"), with auto-reset.

Gestures on this page: only those of the components themselves. Every one has its button or keyboard alternative as specified above.

---

## 11. File / implementation plan (for the coder)

| File | Action | Responsibility |
|---|---|---|
| `src/styles/tokens.css` | change | Final color, ramp, state, surface tokens (§3); radius, z-index, layout tokens (§6); CSS duration/ease vars (§7); `--grain-opacity`; `@theme inline` mapping incl. reset of the default color/radius/ease scales; `prefers-contrast`/`forced-colors` overrides |
| `src/styles/typography.css` | new | `@utility type-*` for every style in §5.3 (family, size, lh, tracking, weight, case, tnum, text-box trim) |
| `src/styles/grain.css` | new | Grain layer (§4) |
| `src/styles/index.css` | change | Import the new files; global base (`color-scheme`, tap-highlight, text-size-adjust, `font-synthesis`, focus-visible ring, safe-area utilities, reduced-motion transform rule) |
| `src/lib/motion.ts` | change | Final durations (incl. `press`, `exit`, `hold`, `stagger`), ease names; creates CustomEases once |
| `src/lib/gsap.ts` | change | Register `CustomEase` |
| `src/lib/haptics.ts` | new | `success()`: feature-detected `navigator.vibrate`, no-op otherwise (§9.6) |
| `src/animations/useReducedMotion.ts` | new | Reactive media-query hook |
| `src/animations/holdToLog.ts` | new | Timeline builders for press / release / complete / reset, normal + reduced (§9.4, §9.8) |
| `src/components/Button.tsx` | new | §8.1 (incl. spinner) |
| `src/components/Card.tsx` | new | §8.2 |
| `src/components/SheetShell.tsx` | new | §8.3 (`<dialog>`, button open/close only) |
| `src/components/RollingNumber.tsx` | new | Digit slots + roll (§8.4, §5.5) |
| `src/components/Stepper.tsx` | new | §8.4 |
| `src/components/ProgressRing.tsx` | new | §8.5 |
| `src/components/Avatar.tsx` | new | §8.6 |
| `src/components/StatLockup.tsx` | new | §8.7 |
| `src/components/HoldToLogButton.tsx` | new | §9 (state machine, input handling, a11y) |
| `src/features/dev-ui/*` | new | `StyleguidePage.tsx` + one file per section + `DevToolbar.tsx` (§10) |
| `src/App.tsx` | change | Minimal router (react-router, per installed v8 API): `/` = current placeholder, `/dev/ui` = lazy styleguide. Real navigation is phase 2 |
| `src/main.tsx` | change | Passive `touchstart` no-op for iOS `:active` (§8) |
| `index.html` | change | `<meta name="color-scheme" content="dark">` |
| `package.json` | change | Add `@blobatar/react`. **Replace `@fontsource-variable/inter` with `@fontsource-variable/plus-jakarta-sans`** (uninstall Inter so it cannot be used by accident) |
| `src/styles/fonts.css` | new | Self-hosted `@font-face` setup: Bebas Neue (`@fontsource/bebas-neue`, latin 400) and Plus Jakarta Sans (`@fontsource-variable/plus-jakarta-sans`, **latin wght normal only**, family `'Plus Jakarta Sans Variable'`). `font-display: swap`. Exposed as `--font-display` / `--font-text` tokens (§5) |

No files in `supabase/`. No env changes.

---

## 12. Acceptance criteria

**Tokens & code hygiene**
- [ ] All values from §3, §5, §6, §7 exist as tokens. A grep finds **no hex/rgb literals** outside `tokens.css` and no raw ms/cubic-bezier outside `tokens.css`/`motion.ts`.
- [ ] Tailwind default colors are unavailable (e.g. `bg-red-500` produces nothing).
- [ ] CSS duration/ease vars and `motion.ts` values are identical.

**Visual**
- [ ] Every pairing in §3.4 is verified with a contrast tool in `/dev/ui` (screenshot of DevTools or a manual list in the PR).
- [ ] On the iPhone, the danger button is never mistaken for the primary button (side-by-side check in `/dev/ui`, palette F). No component uses `--danger` as a solid fill.
- [ ] Labels on primary/accent fills always use `--primary-ink`/`--accent-ink` (§3.4). Measured on an iPhone screenshot **with grain at 0.08**: the primary button label, `--text-low` on `--surface-1` and `--danger` on `--danger-bg` are each ≥ 4.5:1.
- [ ] Strokes, icons and the focus ring use `--primary-text`. A grep finds no `--primary` used as a text color.
- [ ] Action hierarchy without hue (§3.2.1): the `/dev/ui` action-ladder demo shows exactly one chalk-filled button, inline links are underlined, and selected states have a shape indicator. In a 1-second glance test on the iPhone, the user identifies the primary action on the demo screen.
- [ ] Gold appears only in PR / goal-reached / celebration demos, never on buttons, links, nav or focus. The gold tuner shows a pass for the current `--accent`.
- [ ] Chart demos draw data marks only with `--primary-40` and up (or gold for the PR), on `--bg`/`--surface-1`.
- [ ] Bebas is never rendered below 24px. `display-*` text aligns on cap height (StatLockup lines up as in ref. 3).
- [ ] Digit width test: digits do not shift horizontally while cycling, in both Bebas and Plus Jakarta Sans (with `tabular-nums`).
- [ ] Plus Jakarta Sans loads from `@fontsource-variable/plus-jakarta-sans` (latin subset only, no italic). No `label`/`label-s` text in the `/dev/ui` demo screens wraps at 390px width.
- [ ] Grain is visible on the iPhone at arm's length, static, over all surfaces, and hidden with "Increase Contrast" on.

**Motion & performance (iPhone, Safari Web Inspector)**
- [ ] No grain repaint while scrolling or holding. Hold-to-log, roll, sheet and ring animate only transform/opacity/SVG stroke properties with no visible frame drops.
- [ ] Button press scale is visible on touch (the `:active` fix works). Press-in feels instant (100ms) and release settles smoothly (160ms) without a hard jump.
- [ ] Slow-mo 0.25× review of the completion morph is approved by the advisor, or the fallback (§9.4) is used.

**Hold-to-log (iPhone)**
- [ ] Holding ≥ 700ms completes. `onComplete` fires once, at completion (event log).
- [ ] Release at about 50% → the ring snaps back in about 200ms. Re-press mid-snap-back continues from the current value.
- [ ] A quick tap → no log, tap hint shown.
- [ ] Long-press shows no text selection, loupe, callout or context menu. The page does not scroll while holding.
- [ ] A second finger during the hold has no effect. Sliding the finger > 10px cancels.
- [ ] Switching apps mid-hold → cancelled, no log.
- [ ] Desktop keyboard: Tab to the button, Enter logs immediately with the completion animation. A held Space does not log repeatedly.
- [ ] VoiceOver (iPhone): the button reads "Log set, button" plus the hint. The result of double-tap and of double-tap-and-hold is documented in the PR. "Set logged" is announced.
- [ ] Tap mode: a single tap logs.
- [ ] Reduced Motion on (iOS setting): ring fills, completion is a crossfade, no scale/morph/bounce.

**Components**
- [ ] Every component in §8 shows all listed states in `/dev/ui`, has a visible focus ring with keyboard focus, and none without.
- [ ] Sheet: opens/closes by button, Esc and scrim. Focus is trapped and returns to the trigger. Under reduced motion it only fades.
- [ ] Stepper: keyboard ↑/↓/PageUp/PageDown/Home/End work. Rapid taps never lag behind (the final value is always correct). No float artifacts (0.1 + 0.2 style).
- [ ] ProgressRing: 0 shows no dot, 120% draws a full ring with the label "120%".
- [ ] All touch targets are ≥ 48px (verify with DevTools overlay).

**Layout (iPhone, portrait + landscape)**
- [ ] No content under the Dynamic Island, notch or home indicator. The toolbar tint matches `--bg`.
- [ ] Focusing an input causes no zoom (font ≥ 16px).
- [ ] `/dev/ui` loads directly and after reload on the Vercel URL, and its code is a separate chunk.

---

## 13. Questions for the user (all answered)

> All questions are marked **✅ Decided** and are recorded in `docs/decisions.md`. The remaining non-blocking items are listed at the end of this section.

1. **Primary + accent color.** ✅ **Decided: palette F – Chalk + Medal gold** (§3): chalk `#F2EEE6` primary with ink labels, gold `#FFC93C` accent, warm neutrals. *The gold hex may be tuned later* (limits in §3.2.3, gold tuner in `/dev/ui`). This replaces the earlier "warm orange" decision. The alternatives are in Appendix A.
2. **Text font.** ✅ **Decided: Plus Jakarta Sans Variable** (`@fontsource-variable/plus-jakarta-sans`, replaces Inter). Its tabular figures were verified on the Fontsource latin woff2 (`tnum`, equal 600-unit digit advance). Uppercase label tracking is reduced for its wider capitals (§5.3). Inter and Geist are in Appendix A.
3. **Grain: intensity and placement.** ✅ **Decided: 0.08** ("a little stronger than 0.06, but not too much"), **static, over everything.** Impact on contrast is checked in §3.4: `--text-low` was lifted to `#8F8A7F` so small meta text keeps ≈ 5:1 on cards under the stronger grain.
4. **Hold-to-log duration.** ✅ **Decided: 0.7s.**
5. **"Tap to log" option.** ✅ **Decided: yes, as a user setting. Hold stays the default.** The component supports both modes now; the settings toggle comes with the Me/settings screen.
6. **`/dev/ui` in production.** ✅ **Decided: always reachable, unlisted, lazy-loaded** (so you can test on the iPhone via Vercel). It may become admin-only in phase 3; that would be a new question then.
7. **Blobatar colors.** ✅ **Decided: natural hues, generated by blobatar itself.** Re-checked for palette F: it fits even better. People are the everyday color on the Crew screen, and avatars never carry state, so a blob cannot be confused with PR gold or danger (§8.6).
8. **Decimal separator for weights.** ✅ **Decided: "82.5"**.
9. **Button shape.** ✅ **Decided: rounded rectangle, 16px radius.** Pills stay for icon buttons and hold-to-log.
10. **PLAN.md wording for palette F.** ✅ **Decided: approved as written below.** The main session applies it to PLAN.md; this spec does not edit PLAN.md. F bends PLAN §4.1 "one strong color" and §4.2 "`--primary` = one main color". Approved replacement text:
    - **§4.1 Mood**, replace "Dark, bold, athletic, calm. Big type, lots of black, one strong color." with:
      > Dark, bold, athletic, calm. Big type, lots of black, chalk-white type and actions. **One real color – a medal gold – reserved for achievements.**
    - **§4.2 table**, replace the `--primary` row with:
      > `--primary` | **Chalk** (warm near-white). The action color: carried by fill, size and position, not by hue
    - and the `--accent` row with:
      > `--accent` | **The only real hue** (medal gold), used sparingly and only for achievements (PRs, goal reached, celebrations, Wrapped highlights)
    - **§4.2 rules**, replace "Color is the exception, black is the rule." and "Charts use only primary shades (+ accent for highlights)." with:
      > - Black is the rule, chalk is the voice, gold is the reward.
      > - Hierarchy comes from fill, size and position; there is never more than one primary (chalk-filled) action per view.
      > - Charts use only chalk shades (warm greys) + gold for the record.
    - **§4.2 `--bg` row**: "Near-black, slightly grey (e.g. `#0E0E10` …)" → "Warm near-black `#0F0E0C`".
    - **§11.1 step 5 (Wrapped theme)**: "primary shade from `wrapped/themes.json`" → "animation preset + gold/chalk emphasis from `wrapped/themes.json`". In F the primary ramp is grey, so per-person Wrapped variety comes from motion and layout, not hue.
    - **§16 Open**: tick "Final primary + accent color" with "palette F (gold may be tuned)".
    - *Follow-up from Q2 (same edit pass, not part of the wording vote):*
      - PLAN §4.4 table, Text row: "Candidate: **Inter** (alternatives: DM Sans, Manrope)" → "**Plus Jakarta Sans** (variable, self-hosted)".
      - Remove the §4.4 TODO "final text font".
      - §15.2 install line: `@fontsource-variable/inter` → `@fontsource-variable/plus-jakarta-sans`.
      - §16: tick "Final text font".

### Still open (not blocking approval)
- **Gold fine-tuning:** `--accent` may change later, on device with the `/dev/ui` gold tuner, within the limits in §3.2.3. This is a token-only change.
- **On-device verifications** that this spec cannot settle on paper (§12):
  - contrast with grain from an iPhone screenshot
  - the label-wrap check for Plus Jakarta Sans
  - the VoiceOver double-tap behaviour of hold-to-log
  - the morph quality gate
- **Later phases, not questions now:** `/dev/ui` possibly becoming admin-only (phase 3), and Wrapped theme variety without a hue ramp (phase 7 spec).

---

## Appendix A – Alternatives considered (not used)

Kept for traceability. The tokens and rules above are the only source of truth.

**Round 1–2 (rejected by the user):** amber / volt / ice; bright red-orange + pale aqua (`#FF5B2E`/`#86D8E0`, `#F2492A`/`#9ADFD0`, `#FF6B35`/`#7CC8EB`).

**Round 3 – orange anchored (the user's direction at the time):**

| Option | Primary (fill / text) | Accent | Why not chosen |
|---|---|---|---|
| 0 User original | `#D93508` | `#73CFE8` | Reads red rather than orange, close to danger. Orange text fails AA on black (4.10). The cyan is 3× brighter than the orange, so the accent outshines the primary |
| A Ember + Lagoon | `#C9470C` / `#FF7A45`, white labels | `#7FC6D6` | Solid, but only 4.78 white-label margin under grain. Orange is close to danger (30°) and Strava-coded |
| B Blaze + Deep teal | `#F57A22`, dark labels | `#3FA39A` | Glows, but brown chart mid-tones and close to danger (36°) |
| C Ember + Sand | as A | `#E8CFA6` | Calmest orange option. Celebrations pop little |

All of these used cool neutrals (`#0E0E10`/`#17171A`/`#202024`/`#2A2A2F`, text `#F4F4F5`/`#A1A1AA`/`#83838C`). Static comparison: `docs/design/palette-preview.html`.

**Round 4 – fresh direction, chosen from the product (the user picked F):**

Criteria:
- C1 glance legibility of big colored numbers
- C2 the action pops
- C3 never confused with danger (incl. red-green color blindness)
- C4 a color-blind-safe accent exists
- C5 a clean one-hue chart ramp
- C6 character (athletic, calm, modern, not a cliché)
- C7 OLED/gym comfort

| Hue family | C1 | C2 | C3 | C4 | C5 | C6 | C7 | Total |
|---|---|---|---|---|---|---|---|---|
| Citron / volt (D) | 5 | 5 | 5 | 5 | 3 | 4 | 4 | 31 |
| Ultraviolet (E) | 4 | 5 | 4 | 5 | 5 | 4 | 3 | 30 |
| **Chalk (F, chosen)** | 5 | 2 | 5 | 5 | 4 | 3 | 5 | 29 |
| Glacier aqua | 5 | 4 | 4 | 3 | 4 | 3 | 4 | 27 |
| Signal yellow | 5 | 5 | 4 | 4 | 2 | 2 | 4 | 26 |
| Cobalt blue | 3 | 4 | 5 | 4 | 5 | 2 | 2 | 25 |
| Mint | 4 | 4 | 1 | 3 | 4 | 3 | 4 | 23 |
| Hot magenta | 4 | 5 | 1 | 3 | 4 | 4 | 2 | 23 |
| Orange (reference) | 4 | 4 | 2 | 4 | 2 | 3 | 4 | 23 |

| Finalist | Tokens | Key contrast (on cool neutrals) | Why not chosen |
|---|---|---|---|
| D Citron + Iris | `#D9F04A` (fill = text, ink labels) + `#A98BFF` | 15.2 on bg; accent 7.18 | The user preferred F's calm. Olive chart mid-tones, volt is a known sports cliché |
| E Ultraviolet + Mint | fill `#6B3CF5` / text `#A58CFF` (white labels 5.85) + `#62E0A8` | text 7.16 on bg; fill 3.30 as a shape | The user preferred F. Violet is the current AI/SaaS cliché, and blue blooms on OLED |

F's weak score on C2 ("action pops") is why §3.2.1 exists: hierarchy by polarity, shape, size and position replaces hue.

Research used for round 4:
- [Material dark theme](https://m2.material.io/design/color/dark-theme)
- [Apple HIG dark mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode)
- [LookUp: dark theme for OLED iPhones](https://medium.com/lookup-design/designing-a-dark-theme-for-oled-iphones-e13cdfea7ffe)
- [APCA introduction](https://github.com/Myndex/apca-introduction)
- [web.dev color & contrast](https://web.dev/articles/color-and-contrast-accessibility)
- [Chromostereopsis](https://en.wikipedia.org/wiki/Chromostereopsis)
- [Smashing: designing for colorblindness](https://www.smashingmagazine.com/2024/02/designing-for-colorblindness/)
- [data.europa.eu accessible palettes](https://data.europa.eu/apps/data-visualisation-guide/accessible-colour-palettes)
- [Radix: understanding the scale](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale)

Research used for the orange rounds:
- [Toptal dark-mode tips](https://www.toptal.com/designers/ui/dark-mode-ui-design-tips)
- [Strava brand guidelines](https://developers.strava.com/guidelines/)
- [Mobbin WHOOP colors](https://mobbin.com/colors/brand/whoop)

**Text fonts not chosen (§5.1):**

| Font | Package | Latin wght file | `tnum` | Why not chosen |
|---|---|---|---|---|
| Inter | `@fontsource-variable/inter` (was installed as a placeholder) | 48.4 kB | ✅ (1328/2048 units) | The advisor's first recommendation: tallest x-height, most neutral. The user preferred the warmer Plus Jakarta Sans, and Inter is the most generic choice |
| Geist | `@fontsource-variable/geist` | 29.4 kB | ✅ (600 units) | Crisp Swiss grotesk, but reads as "developer tool / Vercel" and is cooler than the warm chalk palette |
| DM Sans, Manrope | – | – | – | Considered in the first draft; Plus Jakarta Sans covers the same warm-geometric niche better |

`tnum` for all three Fontsource variable builds was verified with fontkit on the actual latin woff2 files (main session, 2026-12-16). This replaces an earlier "unverified" note based on third-party docs.

Font research (§5.1):
- [Plus Jakarta Sans releases (tabular figures added in v2.6)](https://github.com/tokotype/PlusJakartaSans)
- [Fontsource Plus Jakarta Sans](https://fontsource.org/fonts/plus-jakarta-sans)
- [Fontsource Geist](https://fontsource.org/fonts/geist)
- [Geist OpenType features (third-party)](https://lexingtonthemes-com.pages.dev/blog/geist-opentype-features)
- File sizes from the unpkg listings of `@fontsource-variable/{inter,plus-jakarta-sans,geist}`
