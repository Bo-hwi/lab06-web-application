# AGENTS.md - apps/web (React client)

Applies to files under `apps/web/`. Root `AGENTS.md` still applies; this file adds client rules.

## Commands

```powershell
npm run dev -w apps/web          # http://localhost:5173, /api proxied to :3000
npm run test -w apps/web         # Vitest + jsdom
npm run typecheck -w apps/web
npm run build -w apps/web
```

## Rules

- Entry point uses `createRoot` from `react-dom/client` inside `<StrictMode>`.
- Validate every external payload with Zod before it reaches state: REST responses (`src/api/*`), Pusher events
  (`usePusherDelta`), env (`src/lib/env.ts`).
- Only `VITE_*` public config in the client. Never add a server secret (Cloudinary API secret, service account) to any
  `VITE_*` variable: Vite embeds every `VITE_*` value in the public bundle.
- Uploads: native `FormData` + `XMLHttpRequest` (for progress). Never set `Content-Type` for multipart.
- Interactive elements are native `<button type="button">` with an accessible name; toggles use `aria-pressed`.
  No `onClick` on `<div>` or `<span>`.
- `key` at the `.map()` call site, using the database `_id`, never the array index.
- Effects: subscribe once, return the cleanup (`unsubscribe`, `unbind_all`, `disconnect`). Never put form fields in
  the dependency list of a subscription effect.

## Tests

- `test/setup.ts` fails any test that calls `console.error` or `console.warn`. Fix the warning; do not mock it away.
- Use `@testing-library/user-event`, not `element.click()` (updates must run inside `act`).
- Stub `fetch` and `XMLHttpRequest`; never call Firebase, Cloudinary or Pusher from a unit test.
- Test data shown in the UI is labelled `SAMPLE`.
