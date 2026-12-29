/**
 * The person who built MOVA (spec 20 §11.4, values approved by him 2026-12-28).
 * Shown in the showcase hero, author block and footer, and repeated in README.md;
 * author.test.ts keeps both in sync. No email address here (spec 20 Q2).
 */
export interface Author {
  /** Full name as it should appear. Max 40 characters. */
  name: string
  /** One line, no full stop. Max 60 characters. */
  role: string
  /** GitHub profile URL, starts with https://github.com/ */
  github: string
  /** LinkedIn profile URL, starts with https://www.linkedin.com/in/. Optional: the button and README link render only when set. */
  linkedin?: string
}

export const AUTHOR: Author = {
  name: 'Vassilij Misenko',
  role: 'Frontend Developer',
  github: 'https://github.com/VassjaM',
  // linkedin: not set for now (user decision 2026-12-28)
}
