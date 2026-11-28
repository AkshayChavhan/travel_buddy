// Gives Node an in-memory IndexedDB so Dexie code runs in tests exactly as in
// the browser. Imported once for every test file via vitest.config.ts.
import "fake-indexeddb/auto";
