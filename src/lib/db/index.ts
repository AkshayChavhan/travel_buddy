import { TravelBuddyDB } from "./schema";

// Dexie only touches IndexedDB when a query runs, so constructing the instance
// at module load is safe on the server; the queries themselves must run in the
// browser. Components reach the database through hooks in topic 05+.
export const db = new TravelBuddyDB();
export type { TravelBuddyDB } from "./schema";
