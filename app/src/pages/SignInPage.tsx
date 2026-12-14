import { useState, type FormEvent } from 'react'

export function SignInPage({ onSignIn }: { onSignIn: (email: string) => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await onSignIn(email)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4 rounded-lg border border-slate-200 bg-white p-6">
        <div>
          <h1 className="text-2xl font-semibold">Norg</h1>
          <p className="mt-1 text-sm text-slate-600">Sign in with your email. A new email creates a new profile and datastore on this device.</p>
        </div>
        <input
          type="email"
          autoComplete="email"
          autoFocus
          className="w-full rounded border border-slate-300 px-3 py-2"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button type="submit" className="w-full rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50" disabled={busy || !email.trim()}>
          Continue
        </button>
        <p className="text-xs text-slate-500">
          Norg, the note organiser, runs in your browser and keeps your notes on this device. Your email is only used to find your
          notes again on this device. There is no tracking and it is never sent anywhere, so any address will do, even a made-up one.
          Just use the same one next time.
        </p>
      </form>
    </div>
  )
}
