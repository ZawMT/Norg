import { eq } from 'drizzle-orm'
import type { Db } from '../db'
import { users, type User } from '../db/schema'
import { defaultDisplayName, normalizeEmail } from '../lib/email'

export function getUser(db: Db, id: string): Promise<User | undefined> {
  return db.select().from(users).where(eq(users.id, id)).get()
}

/**
 * Local sign-in: an existing email signs in as that user; a new email creates one.
 * No password locally. The hosted version will verify the email with a one-time code.
 */
export async function signInWithEmail(db: Db, input: string): Promise<{ user: User; created: boolean }> {
  const check = normalizeEmail(input)
  if (!check.ok) throw new Error(check.error)

  const existing = await db.select().from(users).where(eq(users.email, check.email)).get()
  if (existing) return { user: existing, created: false }

  const user: User = {
    id: crypto.randomUUID(),
    email: check.email,
    displayName: defaultDisplayName(check.email),
    createdAt: new Date(),
  }
  await db.insert(users).values(user)
  return { user, created: true }
}
