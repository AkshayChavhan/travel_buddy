import { defineConfig } from "drizzle-kit";

// Used only by `drizzle-kit generate` to write SQL migrations into drizzle/.
// At runtime the app applies them itself (src/server/db/index.ts).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
});
