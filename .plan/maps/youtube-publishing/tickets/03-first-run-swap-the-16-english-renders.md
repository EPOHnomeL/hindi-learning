---
type: task
blocked_by: [01, 02]
---
# First run: swap the 16 English renders

## Question

Put step 3's 16 re-voiced English videos (listed in [spec.md](../spec.md)) on the channel
with the script, replacing the Kokoro uploads.

1. `pnpm youtube:publish --match`, commit the manifest diff so the old-to-new pairing is on record before anything moves.
2. Tell Jonathan which renders found no old video (they upload as new and unlist nothing).
3. `pnpm youtube:publish`: 16 uploads, old ones unlisted, the English ad's `adUrl` moved off `u6Xu-5lD5Vo`.
4. Set each Short's "Related video" in Studio (Jonathan, or the agent in a browser with him), since the API has no field for it.

## Done when

- Every manifest row has a `newId`, and each matched old id reads `unlisted` in a
  `videos.list` call.
- The English Edition's Ad link on prod is the new ad's URL.
- The new links replace the 2026-12-04 table in
  `docs/guides/course-ad/prophetic-school-ad.md`, dated.
- The Answer says plainly that the videos went public unwatched, by Jonathan's
  2026-12-09 choice, unless he watched them first.
