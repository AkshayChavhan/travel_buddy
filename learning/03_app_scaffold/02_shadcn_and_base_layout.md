# 02 · shadcn/ui and the base layout

## What is about to happen

The app gets its component library and its skeleton of screens:

- **shadcn/ui** is initialised (`npx shadcn init -d`) and the components the plan's screens need are added: button, card, badge, sheet, slider, switch, dialog, tabs, separator, scroll-area, progress, input, label, skeleton, toggle. They are copied into `src/components/ui/` as source, so they can be edited.
- The **Button** gets two extra sizes, `xl` (56 px tall) and `icon-xl`, for the driving controls in PLAN 5.5.1.
- A **bottom tab bar** (Home, Download, Nearby, Settings) with 72 px tall targets.
- **Placeholder pages** for every planned screen, each saying which topic will build it: download, nearby, settings, trips, account, place/[id], guide, login, locked.
- Root layout sets the PWA-ish viewport (`viewportFit: cover`, theme colour) and Apple web-app metadata.

```
 src/app/
 ├── layout.tsx            fonts, metadata, viewport; no chrome
 ├── (tabs)/               route group: screens WITH the tab bar
 │   ├── layout.tsx        bottom padding + <Suspense><BottomNav/></Suspense>
 │   ├── page.tsx          Home: big "Start guide", packs card, last trip card
 │   ├── download/ nearby/ settings/ trips/ account/ place/[id]/
 └── guide/ login/ locked/ fullscreen screens, no tab bar
```

## Why

- **shadcn/ui** gives accessible, unstyled-by-default components as source files rather than a dependency, which fits a learning project: every component can be read and changed.
- **Route group `(tabs)`** instead of a shell component that checks the pathname. Next.js layouts already express "these screens share chrome"; a group makes that explicit and keeps `usePathname` out of the fullscreen screens.
- **Placeholders now** so navigation can be tested end to end from day one and later topics replace a file instead of inventing a route.

## What I learned

- **shadcn v4 is built on Base UI, not Radix.** Two consequences hit immediately: there is no `asChild`; a button that should render as a link takes `render={<Link href="…" />}`. And `cn` comes from a small package literally named `cn` rather than `clsx` + `tailwind-merge`.
- **Cache Components change what is allowed where.** Two build failures taught the rules: (1) `usePathname()` in a client component is URL data and must be inside a `<Suspense>` boundary when a dynamic route renders it, which is why the tab bar is wrapped; (2) `await params` in a page is runtime data, so the dynamic `/place/[id]` page renders a Suspense boundary around an inner async component. The build output then marks that route `◐ Partial Prerender`: a static shell with the dynamic part streamed.
- `git mv -k` on untracked folders silently does nothing (the `-k` swallows the error), so the first attempt to move the tab screens into the group left them in place. Plain `mv` was needed; the lesson is to check the file list after a move.
- Default shadcn button heights (32 px) are far too small for a car. The `xl` size exists so the guide screen never has to override classes ad hoc.
