export type EmailCheck = { ok: true; email: string } | { ok: false; error: string }

/** Trims and lowercases, so the same address always maps to the same user. Basic format check only. */
export function normalizeEmail(input: string): EmailCheck {
  const email = input.trim().toLowerCase()
  if (email === '') return { ok: false, error: 'Enter your email address.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'That doesn’t look like an email address.' }
  return { ok: true, email }
}

/** Default display name: the part before the "@". */
export function defaultDisplayName(email: string): string {
  return email.split('@')[0]
}
