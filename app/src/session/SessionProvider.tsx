/**
 * Who is signed in on this device. The signed-in user's id is kept in localStorage,
 * so it survives reloads and app restarts until the user signs out.
 */
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react'
import { getUser, signInWithEmail } from '../data/users'
import { useDb } from '../db/DatabaseProvider'
import type { User } from '../db/schema'
import { SignInPage } from '../pages/SignInPage'

const SESSION_KEY = 'norg.session.userId'

/** The screens shown after typing an email: About every time, then presets for a new profile. */
type WelcomeStep = 'about' | 'presets'

interface Session {
  user: User
  signOut: () => void
  /** The welcome screen to show instead of the current page, or null. Not shown after a reload. */
  welcome: WelcomeStep | null
  /** True if a new profile was just created: presets are then offered once, after About. */
  isNewProfile: boolean
  showPresets: () => void
  endWelcome: () => void
}

const SessionContext = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const db = useDb()
  const [user, setUser] = useState<User | null>(null)
  const [welcome, setWelcome] = useState<WelcomeStep | null>(null)
  const [isNewProfile, setIsNewProfile] = useState(false)
  const [restoring, setRestoring] = useState(() => localStorage.getItem(SESSION_KEY) !== null)

  useEffect(() => {
    const userId = localStorage.getItem(SESSION_KEY)
    if (!userId) return
    getUser(db, userId)
      .then((found) => {
        if (found) setUser(found)
        else localStorage.removeItem(SESSION_KEY)
      })
      .finally(() => setRestoring(false))
  }, [db])

  const signIn = useCallback(
    async (email: string) => {
      const { user: signedIn, created } = await signInWithEmail(db, email)
      localStorage.setItem(SESSION_KEY, signedIn.id)
      setIsNewProfile(created)
      setWelcome('about')
      setUser(signedIn)
    },
    [db],
  )

  const signOut = useCallback(() => {
    localStorage.removeItem(SESSION_KEY)
    setWelcome(null)
    setIsNewProfile(false)
    setUser(null)
  }, [])
  const showPresets = useCallback(() => setWelcome('presets'), [])
  const endWelcome = useCallback(() => {
    setWelcome(null)
    setIsNewProfile(false)
  }, [])

  if (restoring) return <div className="p-6 text-slate-500">Opening your notes…</div>
  if (!user) return <SignInPage onSignIn={signIn} />

  return <SessionContext value={{ user, signOut, welcome, isNewProfile, showPresets, endWelcome }}>{children}</SessionContext>
}

// oxlint-disable-next-line react/only-export-components
export function useSession(): Session {
  const session = use(SessionContext)
  if (!session) throw new Error('useSession must be used inside <SessionProvider>.')
  return session
}
