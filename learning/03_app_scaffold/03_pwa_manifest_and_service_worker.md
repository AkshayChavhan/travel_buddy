# 03 · PWA: manifest, icons and the service worker

## What is about to happen

The app becomes installable and loads without network:

1. **Icons** are generated from one SVG by `scripts/make-icons.mjs` (uses `sharp`): 192 and 512 px standard icons, 192 and 512 px *maskable* icons for Android's shaped masks, a 180 px Apple touch icon, and a favicon.
2. **Web app manifest** at `src/app/manifest.ts`. Next.js serves it at `/manifest.webmanifest` and links it from every page. `display: standalone`, teal theme colour, two shortcuts (Start guide, Nearby).
3. **Service worker** with Serwist in *configurator mode*: `serwist.config.js` describes the build, `src/app/sw.ts` is the worker source, `serwist build` compiles it to `public/sw.js` after `next build`. `<SerwistProvider swUrl="/sw.js">` in the root layout registers it.
4. **Offline fallback page** at `/~offline`, precached, shown when a never-visited page is requested with no network.

```
 npm run build
   ├─ next build        → .next/ (34 static files + prerendered pages)
   └─ serwist build     → reads .next/, writes public/sw.js with the precache list
 browser
   ├─ loads /, SerwistProvider registers /sw.js
   ├─ sw installs: precaches app shell (JS, CSS, pages, icons, /~offline)
   └─ later, offline: shell served from cache; unknown page → /~offline
```

## Why

- **Configurator mode, not the classic `withSerwist` wrapper.** Next 16 bundles with Turbopack; the wrapper hooks into webpack's lifecycle and the docs mark it webpack-only. Configurator mode runs Serwist's own esbuild step after Next finishes, so it also sees the prerendered routes and precaches them.
- **Maskable icons** are separate files with the mark inside the central 80%, because Android crops icons into circles or squircles and would otherwise clip the compass.
- **One SVG source** for all icons keeps the artwork reproducible: change the SVG, run `npm run icons`.
- **`skipWaiting` + `clientsClaim`** so an updated worker takes over at once. An "app updated" toast comes in the polish topic.
- **Offline page is deliberately plain**: it must render from the precache with no data, and it points to Home where the downloaded packs are.

## What I learned

- The Serwist CLI looks only for `serwist.config.js`; it does not try `.mjs`. Because the file uses `import`, Node warned about an untyped module on every build. Adding `"type": "module"` to `package.json` fixed it, and nothing in Next 16 objected (`next.config.ts` and `eslint.config.mjs` are fine with it).
- The built `public/sw.js` must be ignored by ESLint as well as git. Linting it produced 89 findings in generated code.
- Next's lint rule forbids `<a href="/">` even on the offline page; `<Link>` works there too because the fallback HTML still boots the app.
- Next.js warned that it "ignored package-lock.json" one folder above the repo and guessed the wrong project root. `outputFileTracingRoot: import.meta.dirname` pins it.
- **Correction from sub-task 3.6:** the worker built here did not actually install in a browser. Two bugs were hiding behind the green build: a duplicate `/~offline` precache entry, and three Next 16 build manifests that are written to disk but never served. Both fixes are in `serwist.config.js` and explained in [06_pwa_verification.md](06_pwa_verification.md).
- `serwist build` reported 34 precached URLs at about 900 kB for the empty shell (30 after the fix above). That number is the baseline to watch as screens are added; the map library in topic 09 will be the big jump.
