/**
 * Runs before every test file (see vitest.config.ts).
 *
 * - The browser-only "save the database to IndexedDB" step is turned off: tests use
 *   an in-memory sql.js database instead (see testDb.ts).
 * - Image files are kept in a Map instead of IndexedDB (src/lib/imageStore.ts), with the
 *   same functions. Fake IndexedDB libraries don't keep a stored Blob usable.
 * - createImageBitmap (reading an image's size) doesn't exist outside a browser,
 *   so a stand-in reports a fixed size.
 */
import { vi } from 'vitest'

vi.mock('../db/connection', () => ({
  DB_NAME: 'norg-test',
  isWeb: false,
  openConnection: () => Promise.reject(new Error('Tests use createTestDb() instead.')),
  enableForeignKeys: async () => {},
  saveWebStore: async () => {},
}))

vi.mock('../lib/imageStore', () => {
  const files = new Map<string, Blob>()
  return {
    putImageBlob: async (id: string, blob: Blob) => void files.set(id, blob),
    getImageBlob: async (id: string) => files.get(id),
    deleteImageBlobs: async (ids: string[]) => ids.forEach((id) => files.delete(id)),
    getImageUrl: async (id: string) => (files.has(id) ? `blob:test/${id}` : undefined),
  }
})

vi.stubGlobal('createImageBitmap', async () => ({ width: 40, height: 20, close: () => {} }))
