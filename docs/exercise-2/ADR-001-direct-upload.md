# ADR-001: Sunset GridFS, upload media directly to object storage

- Status: Accepted
- Date: 2026-12-14
- Context source: Lab 6 slide 10 (Exercise 1.1), slide 11 (Exercise 1.2), slide 12 (Sprint 2), slide 18 (defense)
- Branch: `exercise/2`

## Context

The legacy Lab 6 app stored uploaded images in MongoDB through GridFS (`gridfs-stream`, later
`multer-gridfs-storage`): the API received the whole file, split it into 255 KB chunk documents in `fs.chunks`, and
streamed it back on every view.

Problems with that design:

1. **Dead dependency.** `gridfs-stream` has had no release since 2015 and npm marks it deprecated:

   | Command | Output (registry, 2026-12-14) |
   |---------|-------------------------------|
   | `npm view gridfs-stream version` | `1.1.1` |
   | `npm view gridfs-stream time --json` (last entry) | `"1.1.1": "2015-04-03T09:14:28.565Z"` |
   | `npm view gridfs-stream deprecated` | `This project has been sunset. Please migrate to an alternative.` |
   | `npm view gridfs-stream time.modified` | `2025-08-12T22:48:10.120Z` (metadata change for the deprecation notice, not a code release) |

2. **The maintained replacement does not fit this stack.** `multer-gridfs-storage` still ships releases, but its peer
   range requires a newer MongoDB driver than Mongoose 8 uses:

   | Command | Output (registry, 2026-12-14) |
   |---------|-------------------------------|
   | `npm view multer-gridfs-storage version time.modified` | `6.2.3`, `2026-11-03T19:38:08.101Z` |
   | `npm view multer-gridfs-storage peerDependencies` | `{ multer: '^2.2.0', mongodb: '^7.5.0', '@types/multer': '^2.2.0' }` |

   This repo pins Mongoose 8 with the `mongodb ~6.22.0` driver (root `package.json` `overrides`, audit C0-2 and
   `homework/1` C1-1). A `mongodb ^7.5.0` peer would mean two drivers or a Mongoose major upgrade.

3. **Wrong tool for media even when it works.**
   - Every image byte passes through API memory and the MongoDB connection pool, competing with feed queries.
   - Chunks inflate the working set of the database.
   - No CDN edge cache and no on-the-fly resizing; every view is a database read.

## Decision

Browsers upload images **directly** to object storage using a **short-lived signature issued by the API**. The API
and MongoDB only ever see JSON metadata.

Provider: **Cloudinary signed upload** (free tier, already configured in `homework/1`).
Alternative kept open: **Cloudflare R2 / AWS S3 presigned `PUT`** (`@aws-sdk/s3-request-presigner`, `expiresIn` 120-300 s),
which slides 24-25 use.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (React)
    participant A as API (Express 5)
    participant C as Cloudinary
    participant M as MongoDB

    B->>A: POST /api/v2/media/sign<br/>Authorization: Bearer <Firebase ID token><br/>{ mimeType, size }
    Note over A: 401 if token missing or invalid<br/>400 if MIME not jpeg/png/webp or size > 5 MB
    A-->>B: { signature, timestamp, folder, apiKey, cloudName }<br/>(API secret never leaves the server)
    B->>C: POST https://api.cloudinary.com/v1_1/<cloud>/image/upload<br/>multipart FormData (file + signed params)<br/>XMLHttpRequest upload.onprogress
    C-->>B: { secure_url, public_id, ... }
    B->>A: POST /api/v2/posts (Bearer)<br/>{ caption, mediaUrl: secure_url }
    Note over A: 400 unless mediaUrl is on our cloud<br/>and inside evidence-feed/<uid>/
    A->>M: insert { authorUid, username, caption, mediaUrl, createdAt }
    A-->>B: 201 Post
```

## How the signature limits what a client can write

Slide 18 asks how short-lived signed uploads stop arbitrary server writes. In this design:

- **No write path on the API.** The API never accepts image bytes for posts, so there is no endpoint that writes
  attacker-chosen files to the server disk or database.
- **The secret stays on the server.** The browser receives a signature, not the API secret. It cannot sign different
  parameters.
- **Parameters are bound.** The signature covers `timestamp`, `folder` (`evidence-feed/<uid>`) and `allowed_formats`.
  Changing any of them, uploading to another user's folder, or sending a non-image format makes Cloudinary reject
  the upload.
- **Time-bounded.** Cloudinary rejects signatures whose `timestamp` is older than about one hour. This is the
  Cloudinary equivalent of `expiresIn`. It is not configurable per request, so the API does not advertise a TTL
  (TASK_DECOMPOSITION C2).
- **Ownership check on save.** `POST /api/v2/posts` stores a `mediaUrl` only if it is on our cloud and inside the
  caller's folder, so a user cannot attach someone else's upload or an external URL.
- **Size.** The 5 MB limit is enforced by the client before signing and by the sign route. A Cloudinary signature
  cannot bind the byte size; see `homework/1` C1-4 (`badcc44`). With R2/S3, a signed `Content-Length` would close
  this gap.

## Consequences

Positive:

- Media is served from Cloudinary's CDN with transforms; the API and MongoDB carry only small JSON documents.
- No GridFS packages, so no second MongoDB driver.

Negative / accepted:

- A third-party dependency (Cloudinary) and its signature rules.
- File size cannot be cryptographically bound with Cloudinary signatures (mitigated above).
- Orphaned uploads (uploaded but never posted) are possible. Not handled in this exercise; a cleanup job could list
  `evidence-feed/*` assets with no matching post.

## Verification

Tracked in `docs/exercise-2/VERIFICATION.md`: `git grep -n gridfs -- apps packages` is empty, the sign route tests
(401/400/200), and a DevTools Network capture showing the image request going to `api.cloudinary.com`.
