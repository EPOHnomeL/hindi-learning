# Spec: publish rendered videos to YouTube with one command Claude runs

Asked 2026-12-09 by Jonathan: "ideate how to upload these videos a bit more automatically,
automated with Claude". Grilled the same day in work-queue step 13. Planning only: nothing
here is built, and nothing on YouTube was uploaded, deleted or changed while writing it.

## The problem

Step 3 re-rendered 16 English videos with the Edge Andrew and Ava voices on 2026-12-08:

- `brag-output/prophetic-school-standard/en/brag.mp4` (the English long ad)
- `brag-output/prophetic-school-shorts/en/01-voice.mp4` to `11-peek3.mp4` (11 Shorts)
- `brag-output/hearing-gods-voice/brag.mp4`, `brag-25s.mp4`, `brag-50s.mp4`
- `brag-output/prophetic-school-voices/brag.mp4`

The Kokoro versions sit beside each as `*-kokoro.mp4` or `en-kokoro/`. Today Jonathan swaps
each YouTube upload by hand in Studio, following
[prophetic-school-ad.md](../../../docs/guides/course-ad/prophetic-school-ad.md) and
[prophetic-school-shorts.md](../../../docs/guides/course-ad/prophetic-school-shorts.md)
("Posting a Short"). Every future re-render (other languages, new voices) repeats that.
The agent has no way to upload.

## YouTube facts this rests on

Read from Google's own docs on 2026-12-09. Re-check before building; two of them changed in
2026.

- **A video's file cannot be replaced.** `videos.update` changes metadata only and takes no
  media. No YouTube Help page offers a file swap either. So a re-voiced video is a **new
  upload with a new id**: its views, likes and comments start at zero, and every link to
  the old id keeps pointing at the old video.
  ([videos/update](https://developers.google.com/youtube/v3/docs/videos/update))
- **Quota.** Since 2026-06-01, `videos.insert` has its own bucket: 100 uploads per day per
  project, 1 unit each. Everything else shares 10,000 units per day: `videos.update` 50,
  `thumbnails.set` 50, `playlistItems.insert` 50, `videos.list` 1. A 16-video swap costs
  16 uploads plus about 16 x (50 thumbnail + 50 unlist old) = 1,600 units: well inside.
  ([determine_quota_cost](https://developers.google.com/youtube/v3/determine_quota_cost),
  [revision history](https://developers.google.com/youtube/v3/revision_history))
- **No audit needed for Public.** The 2020-07-28 rule that locked uploads from unverified
  API projects to Private was reversed on **2026-11-02**: "Videos uploaded through the
  videos.insert method from unverified API projects are no longer restricted to private
  viewing mode." ([revision history](https://developers.google.com/youtube/v3/revision_history),
  [uploading guide](https://developers.google.com/youtube/v3/guides/uploading_a_video))
- **OAuth, not a service account.** "Operations that insert, update, or delete resources
  always require user authorization." Scope `youtube.upload` uploads; changing the old
  video's privacy needs `youtube` (or `youtube.force-ssl`).
  ([getting started](https://developers.google.com/youtube/v3/getting-started))
- **Refresh tokens die after 7 days while the Cloud app is in Testing** (External user
  type). In Production an unverified app shows an "unverified app" warning at consent and
  is capped at 100 users, which one channel owner never reaches.
  ([OAuth 2.0](https://developers.google.com/identity/protocols/oauth2),
  [Audience](https://support.google.com/cloud/answer/15549945))
- **Visibility and scheduling.** `videos.insert` takes `status.privacyStatus`
  (public, unlisted, private; omitted means public). `status.publishAt` exists but only
  for Private, never-published videos.
  ([videos](https://developers.google.com/youtube/v3/docs/videos))
- **`videos.update` clears what it is not sent.** Updating `snippet` needs `title` and
  `categoryId`, and omitted fields such as `description` and `tags` are wiped. Unlisting
  the old video must send the `status` part only, with every writable `status` field read
  back first, since `embeddable` and `publicStatsViewable` reset to false if omitted.
- **Not in the API, as far as the docs say:** the Shorts "Related video" link (step 4 of
  "Posting a Short"). Thumbnails go through `thumbnails.set` once processing succeeds.

## Decisions (grilled 2026-12-09)

1. **Old upload goes Unlisted, never deleted.** Links already shared keep playing (with
   the old voice); it leaves the channel page and search; reversible. The app's Ad link
   (`editionLinks.adUrl`) moves to the new id. The script never deletes a video.
2. **Fully automatic: no watch step.** Jonathan chose this over the recommended
   "upload Private, he says publish". New videos go straight to their manifest
   visibility, and the old one is unlisted in the same run. Consequence he accepted: the
   16 step-3 renders, which nobody has watched (thread 3, 2026-12-08), go public unseen.
3. **A local pnpm script Claude runs** (`scripts/youtube-publish.ts`), not an MCP server,
   a render hook or a cloud job. The mp4s exist only on this machine (`brag-output/` is
   gitignored), so a cloud job would first need them copied somewhere.
4. **Token in a file under the user profile**: `%APPDATA%\ywampotch-youtube\token.json`,
   written by the script's own one-time browser sign-in, outside git and never printed.
   The Cloud project's OAuth app is switched to **In production** so the token does not
   die every 7 days.

## Routine calls made while writing this (Jonathan can reverse any)

- **The manifest is the gate.** With no human watch step, nothing goes up unless it has a
  row in a committed manifest at `scripts/youtube-manifest.json` (config, so not under
  `.plan/`): file path,
  title, description, visibility, thumbnail path, the old video id it replaces (or none),
  and the new id once uploaded. A row with a new id is skipped, so reruns are safe.
- **Visibility per row, honesty rules kept.** French and Hindi rows are `unlisted` until
  their Editions are published, as the ad guide requires. The script trusts the manifest
  value; the rule lives in the guide, not in code.
- **A new upload is checked before the old is touched.** The old video is unlisted only
  after the new one's `processingStatus` is `succeeded` and its thumbnail is set. A
  failure leaves the old one public.
- **Old ids come from the channel, not from memory.** The first run lists the channel's
  uploads (read-only, 1 unit per page) and matches by title; only the English ad's id is
  recorded in the repo (`u6Xu-5lD5Vo`, prophetic-school-ad.md). A video with no confident
  match uploads as new and unlists nothing. The matched list is written into the manifest
  before any upload, so the first run is reviewable in a diff.
- **Ad link update through a new `internalMutation`**, run with `convex run --prod`,
  because `translatorSheet.setLink` is owner-authenticated and a script cannot sign in as
  the owner. Only rows that name an Edition update a link.
- **Titles and descriptions come from the existing guides**, copied into the manifest:
  Shorts titles from the prophetic-school-shorts table plus
  ` | Growing your relationship with the Holy Spirit` (trimmed to 100 chars), descriptions
  plain text with no links (the channel could not post links on 2026-12-04).
- **The Shorts "Related video" link stays manual**: no API field for it was found. The run
  ends by listing which Shorts need it set in Studio.
- **Playlists:** none exist in the repo's records, so v1 adds nothing to playlists.
- **Client library:** `googleapis` (Google's own Node client) as a dev dependency, with its
  loopback-redirect OAuth for the one-time sign-in.

## Out of scope

- Deleting any video, ever.
- Other channels or other tenants.
- Running anywhere but this machine.
- Rendering. The script starts from finished mp4s.
- Non-English ads and Shorts. The manifest takes them once they exist and a speaker has
  checked them (ad guide's honesty rules).
