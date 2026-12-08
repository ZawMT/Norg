/**
 * Opens the local SQLite database through @capacitor-community/sqlite.
 *
 * - Android: native SQLite file in the app's private storage.
 * - Browser: SQLite compiled to WebAssembly (jeep-sqlite / sql.js), saved to IndexedDB.
 *
 * Both platforms go through the same plugin API, so the rest of the app doesn't care
 * which one it runs on. See notes/tech/01_stack.md.
 */
import { Capacitor } from '@capacitor/core'
import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite'

export const DB_NAME = 'norg'

export const isWeb = Capacitor.getPlatform() === 'web'

const sqlite = new SQLiteConnection(CapacitorSQLite)

async function setUpWebStore(): Promise<void> {
  const { defineCustomElements } = await import('jeep-sqlite/loader')
  await defineCustomElements(window)
  if (!document.querySelector('jeep-sqlite')) {
    document.body.appendChild(document.createElement('jeep-sqlite'))
  }
  await customElements.whenDefined('jeep-sqlite')
  await sqlite.initWebStore()
}

export async function openConnection(): Promise<SQLiteDBConnection> {
  if (isWeb) await setUpWebStore()

  const consistent = (await sqlite.checkConnectionsConsistency()).result
  const exists = (await sqlite.isConnection(DB_NAME, false)).result
  const conn =
    consistent && exists
      ? await sqlite.retrieveConnection(DB_NAME, false)
      : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false)

  await conn.open()
  await enableForeignKeys(conn)
  return conn
}

export async function enableForeignKeys(conn: SQLiteDBConnection): Promise<void> {
  await conn.execute('PRAGMA foreign_keys = ON;', false)
}

/**
 * Browser only: write the in-memory database to IndexedDB.
 * Exporting the database resets PRAGMAs, so foreign keys are switched back on afterwards.
 */
export async function saveWebStore(conn: SQLiteDBConnection): Promise<void> {
  if (!isWeb) return
  await sqlite.saveToStore(DB_NAME)
  await enableForeignKeys(conn)
}
