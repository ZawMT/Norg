// Copies the SQLite WebAssembly binary that jeep-sqlite (the browser
// implementation of @capacitor-community/sqlite) loads from /assets.
//
// The .wasm file must match the sql.js version bundled inside jeep-sqlite,
// which is why sql.js is pinned in package.json (jeep-sqlite 2.8.0 → sql.js 1.11.0).
// Upgrade the two together, and check the browser still opens the database.
import { copyFileSync, mkdirSync } from 'node:fs'

mkdirSync('public/assets', { recursive: true })
copyFileSync('node_modules/sql.js/dist/sql-wasm.wasm', 'public/assets/sql-wasm.wasm')
