# MOVA – project rules
- Read PLAN.md first. No new code without an approved spec in docs/specs.
- Use the agents: advisor (opus) for planning/review, coder (sonnet) for implementation.
- All code, identifiers and comments in English. Readable code + short comments.
- Commits: author is the local git identity (v.misenko@web.de). No Co-Authored-By trailers.
- Conventional Commits (feat:, fix:, chore:, docs:, refactor:, style:).
- Mobile first. Gestures always have a button alternative.
- Every animation respects prefers-reduced-motion.
- Colors, typography and motion only from design tokens (src/styles/tokens.css, src/lib/motion.ts).
- Units: kg only.
