# Defense Cheatsheet - Lab 6 slide 18

Each answer is meant to be said from memory in under 60 seconds (about 120-140 words).
File names are there so I can open the code on screen if asked.

## Phase 1 - Closed-book security scoping

### Q1. Why was GridFS eliminated?
GridFS stores the file bytes inside MongoDB, so every upload passes through my Express process and my database.
That costs RAM and bandwidth, makes the API a bottleneck, and puts large binary blobs in the same backups as small
documents. The usual helper, `multer-gridfs-storage` 6.2.3, also needs `mongodb ^7.5.0`, while Mongoose 8 is pinned to
driver 6.22 in this repo, so it would not even install cleanly (`ADR-001`, `68d5f05`). Instead the browser uploads
directly to Cloudinary and the API stores only the CDN URL and caption. The server never receives the file bytes,
except the small avatar route, which is capped by multer at 5 MB and checked by magic bytes.

### Q2. How do short-lived signed uploads prevent arbitrary server writes?
The client cannot write anywhere on its own. It must first call `POST /api/v2/media/sign` with a Firebase token. The
server signs exactly three parameters with the Cloudinary API secret: `timestamp`, `folder = evidence-feed/<uid>` and
`allowed_formats` (`apps/api/src/routes/media.ts`). If the client changes the folder or the format, the signature no
longer matches and Cloudinary rejects the upload. The secret never leaves the server. Cloudinary rejects a signature
about one hour after its timestamp, so a leaked signature expires. It is not a per-request TTL I set myself. Then
`POST /posts` checks that `mediaUrl` is under my cloud name and my own uid folder, so I cannot attach someone else's
file.

### Q3. Why 401 before 400?
The auth guard runs before body validation (`verifyFirebaseToken.ts`). An anonymous caller gets 401 and learns nothing
about which MIME types or sizes the API accepts. If validation ran first, a 400 with Zod details would describe the
API to anyone. The guard also treats the literal strings `"undefined"` and `"null"` as missing tokens, because a
signed-out client that interpolates a missing token sends exactly that. `apps/api/test/media-sign.test.ts` checks that an anonymous
invalid body gets 401, not 400.

## Phase 2 - Bounded AI debugging (likely injected faults)

### Q4. Race condition in delta updates
Pusher can deliver the same `inserted` event twice, and the event can also race with my own `POST` response, which
dispatches the same post. The fix lives in `feedReducer.ts`: `POST_RECEIVED` checks `state.posts` for the same `_id`
**inside the reducer**. React runs reducers in order on the latest state, so two dispatches in one batch cannot both
add the post. A bug a teacher might inject: dedupe in the component using a stale `posts` from a closure, or putting
`feed` in the effect dependencies, which reconnects the socket on every post. To verify the AI's patch I run
`apps/web/test/feedReducer.test.ts`: the same `_id` twice must leave one card and return the same state object.

### Q5. Invalid Zod schema in an MCP tool
Tools are registered with `registerTool(name, { inputSchema, outputSchema, annotations }, handler)` using the v2
`@modelcontextprotocol/server` package. The legacy v1 style `server.tool(name, rawShape, cb)` is the classic AI
hallucination. Typical injected faults: a raw object instead of `z.object`, `z.string().url()` (deprecated in Zod 4,
use `z.url()`), or an `outputSchema` that no longer matches `structuredContent`. If the output does not match, the
client rejects the result. My checks: `npm run typecheck`, then the server tests that call each tool through a real
client and assert `structuredContent` and `isError`.

## Phase 3 - Ownership and defense

### Q6. Pusher teardown
The effect in `usePusherDelta.ts` returns a cleanup that calls `channel.unbind_all()`, `pusher.unsubscribe('posts')`
and `pusher.disconnect()`. All three are needed: unbind removes my handler, unsubscribe leaves the channel, disconnect
closes the WebSocket. StrictMode mounts effects twice in development, so a missing cleanup would show as two sockets
and duplicated posts. Dependencies are `[dispatch, key, cluster]`, which are stable values, so the socket opens once.

### Q7. Why types and schemas both?
TypeScript only checks code I compile. Network data, Pusher payloads and MCP tool inputs arrive at runtime, so Zod
parses them at the boundary and the TypeScript type is inferred from the schema (`z.infer`). One source of truth,
checked twice: at build time and at runtime.

### Q8. What does CI prove, and what does it not?
`ci.yml` proves the code builds, lints, passes 150 unit and integration tests, has no secret-like strings or clickable
divs, and that the production bundle renders the feed in Chromium with the API mocked. It does not prove that
Cloudinary, Firebase or Atlas work, because CI has no credentials. Those were checked manually and recorded in
`docs/exercise-2/VERIFICATION.md`.
