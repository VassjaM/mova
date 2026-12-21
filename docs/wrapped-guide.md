# Wrapped – design guide and standard

How MOVA Wrapped is built, what can be changed with little effort, and the rules every new
Wrapped design must follow. Use this file as the brief whenever a new Wrapped design (an "edition")
is planned in a later session. Source of truth for behaviour stays `docs/specs/09-wrapped.md`.

## 1. How a Wrapped is put together

```
stats (SQL get_wrapped_stats / fixtures) ─┐
wrapped/slides.json  (which slides, copy) ─┼─► engine (src/features/wrapped/engine) ─► Story ─► Player + share image
wrapped/themes.json  (look + motion style) ┘        seeded by user id + year
```

- **Stats**: one JSON object per member and year. Every stat path is listed in
  `STAT_REGISTRY` (`engine/stats.ts`) with its type and format.
- **Slides** (`wrapped/slides.json`): each slide = a `layout` + `conditions` on stats + `priority` /
  `group` + text `variants` with `{{placeholders}}`. The engine picks what fits the member's data.
- **Themes** (`wrapped/themes.json`): today `{ id, enter, align }`. The seed picks one theme per
  member and year.
- **Layouts** (`src/features/wrapped/layouts`): intro, big-number, ranking, chart, quote, badge, outro.
  Each has an entrance in `layouts/entrance.ts` and a share drawing in `share/draw/layouts.ts`.
- **Motion values**: `sequence.wrapped` in `src/lib/motion.ts`. **Colours / type**: `src/styles/tokens.css`.
- **Check tools**: `/wrapped/preview` (personas, seeds, themes, speed, reduced motion, ALL SLIDES,
  selection report, validator). Works all year.

## 2. What costs how much

| Change | Effort | Where |
|---|---|---|
| New copy / new variant of a slide | JSON only | `wrapped/slides.json` |
| New slide with an existing layout and existing stats | JSON only | `wrapped/slides.json` (+ check in preview, validator must be clean) |
| Change thresholds, slide count, min workouts | JSON only | `rules` / `conditions` in `slides.json` |
| Add, remove or re-weight a theme (existing enter styles) | JSON only | `wrapped/themes.json` |
| Tune speeds / delays / staggers | 1 file | `sequence.wrapped` in `src/lib/motion.ts` |
| New stat (e.g. "most trained muscle group") | SQL + 3 files | new migration for `get_wrapped_stats`, `STAT_REGISTRY`, fixtures, `database.types.ts` |
| New text entrance style (besides rise / wipe / split) | small code | `ThemeDef.enter` + one branch in `entrance.ts` + tokens + reduced-motion version |
| New colour palette per theme | small code (see §4) | tokens + theme field + a class switch on the frame |
| New layout | larger | `LAYOUTS`, React layout, entrance, share drawing, landscape variant, validator |

## 3. The Wrapped standard (rules every design must keep)

These are fixed. A new edition may change the look, never these.

**Content and privacy**
1. Own data only, except the single crew slide (group totals, ≥ 3 sharing members, rounded down,
   no names, no ranking, no percentages). Spec 08 privacy rules apply.
2. Lifted weight only, kg only. Never body weight. Never time of day.
3. Positive tone only: no "less than last year", no comparisons between members.
4. 5–10 slides, always starting with `intro` and ending with `outro`.
5. Below `minWorkouts` a marked demo plays (no crew slide, no share).
6. Available 1 Dec – 31 Jan only, nothing stored on the server.

**Look**
7. Colours, fonts and motion only from tokens (`tokens.css`, `motion.ts`). No literal hex values
   in components or JSON.
8. Gold (`--accent`) at most once per slide, only on achievement slides (`"gold": true`).
9. Every slide must fit 375×667 portrait and 667×375 landscape without scrolling.
10. Share image: 1080×1920, ends with the "MOVA" + "WRAPPED <year>" band, no name or avatar.

**Motion and access**
11. Every animation has a reduced-motion version (opacity only).
12. No autoplay. Tap, swipe, ‹ › buttons and keyboard all work. A tap finishes a running entrance.
13. Each entrance plays once per playthrough; REPLAY plays them again.
14. Entrances stay short: a slide is readable within ~1 s at 1× speed.

**Done checklist for a new design**
- [ ] Validator in `/wrapped/preview` shows no issues.
- [ ] Every persona × every theme looked at in STORY and ALL SLIDES.
- [ ] 0.25× speed and reduced motion checked.
- [ ] Share image checked for each layout (long names, big numbers).
- [ ] iPhone test on staging (portrait + landscape, share sheet).

## 4. Proposal: "editions" for future years (not built yet)

Goal: a new Wrapped look each year with mostly config work. Plan it as its own spec before building.
The user agreed with points 1–4 as the direction (2026-12-22).

1. **Theme = full design preset.** Extend `ThemeDef`:
   ```json
   {
     "id": "2027-neon",
     "edition": 2027,
     "enter": "rise",
     "align": "center",
     "palette": "neon",
     "motif": "grid",
     "pace": "calm"
   }
   ```
   - `palette`: a named token set in `tokens.css` (e.g. `[data-wrapped-palette="neon"] { --bg: …; --primary: …; }`).
     The player sets the attribute on its frame, so all layouts and the share image pick the colours up
     with no layout changes.
   - `motif`: an optional background decoration (grain, grid, rings), one small component each.
   - `pace`: picks one of a few speed presets in `sequence.wrapped` (calm / default / punchy).
   - `edition`: themes are only picked in their year (`edition` missing = every year).
2. **Edition folder per year** (optional): `wrapped/editions/2027/{themes,slides}.json`, merged over the
   base files. Last year's look stays in git and can be reused.
3. **Enter style library**: rise, wipe, split today. Add new ones one at a time (e.g. "scale", "blur",
   "stamp"), each with its reduced-motion version and tokens, then any theme can use them.
4. **Delights** (idea list from the phase 7 test, 2026-12-22): richer slide transitions, small
   celebration moments (like the G3 burst) on record slides, haptic on the badge, count-up sound-free
   "tick" visuals. Each must follow §3. **Planned with the 2027 edition spec, not in phase 8**
   (user decision 2026-12-22, spec 10 Q9).

### Workflow for a new edition in a later session

Say e.g. "Neues Wrapped-Design für 2027 nach docs/wrapped-guide.md". Then:
1. `advisor` writes a short edition spec (`docs/specs/NN-wrapped-<year>.md`) from §3 + §4: palette, motif,
   enter styles, new slides / stats, and what needs code vs. JSON only.
2. User picks / approves (open questions in simple German).
3. `coder` builds it on `feature/wrapped-<year>`. JSON-only parts first, then code parts.
4. Check with the §3 done checklist, then staging → main before 1 December.
