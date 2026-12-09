---
type: task
blocked_by: []
---
# Build the YouTube publish script

## Question

Build `scripts/youtube-publish.ts` and its manifest as decided in [spec.md](../spec.md).
Building needs no credentials; running against the channel waits for
[01](01-google-cloud-project-and-first-sign-in.md).

- `pnpm youtube:auth`: loopback OAuth with `googleapis`, scopes `youtube.upload` and
  `youtube`, reads `%APPDATA%\ywampotch-youtube\client_secret.json`, writes `token.json`
  beside it. Never prints either.
- `pnpm youtube:publish --check`: read-only. Channel title, upload count, and a dry plan
  of what a run would do (a few `list` units, no uploads).
- `pnpm youtube:publish --match`: read-only. Lists channel uploads and fills each manifest
  row's `replaces` by title, leaving it empty when no confident match. Writes the manifest
  only.
- `pnpm youtube:publish`: for each row with no `newId`: `videos.insert` with the row's
  visibility, wait for processing `succeeded`, `thumbnails.set`, write `newId` to the
  manifest at once, then unlist `replaces` (read its `status`, send it back with
  `privacyStatus: unlisted`), then, if the row names an Edition, move its `adUrl` through a
  new `internalMutation` via `convex run --prod`. Ends by listing Shorts that still need
  their "Related video" set in Studio.
- `scripts/youtube-manifest.json` seeded with the 16 step-3 renders, titles and
  descriptions copied from the two course-ad guides.

Use `tdd` for the pure parts (manifest rows to API calls, title trimming, the
unlist-status merge) with the YouTube client faked. Do not call the real API in tests.

## Done when

- Unit tests cover: a row with `newId` is skipped; the old video is never touched when
  upload, processing or thumbnail fails; the unlist call resends every writable `status`
  field; titles over 100 characters are trimmed at the course name.
- `--check` and `--match` make no write calls (asserted in a test).
- No code path calls `videos.delete`.
- `pnpm typecheck` passes; the guides' "Posting a Short" and upload sections point at the
  script, keeping the manual steps as the fallback.
