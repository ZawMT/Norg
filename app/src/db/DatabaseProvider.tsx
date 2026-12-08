import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { initDatabase, type Db } from '.'

const DatabaseContext = createContext<Db | null>(null)

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    initDatabase()
      .then(setDb)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
  }, [])

  if (error) {
    return (
      <div className="p-6 text-red-700">
        <h1 className="font-semibold">Couldn’t open the database</h1>
        <p className="mt-2 text-sm">{error}</p>
      </div>
    )
  }
  if (!db) return <div className="p-6 text-slate-500">Opening your notes…</div>

  return <DatabaseContext value={db}>{children}</DatabaseContext>
}

// oxlint-disable-next-line react/only-export-components
export function useDb(): Db {
  const db = use(DatabaseContext)
  if (!db) throw new Error('useDb must be used inside <DatabaseProvider>.')
  return db
}
