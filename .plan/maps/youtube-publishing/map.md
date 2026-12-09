# YouTube publishing: a finished render goes live on YouTube without Studio clicks

<!-- INDEX, not a store. The scope is in spec.md; each unit lives in its own ticket. -->

## Destination

Claude can take a set of finished mp4s under `brag-output/` and put them on the YWAM Potch
YouTube channel with one local command: new upload, thumbnail, visibility, the old version
unlisted and the app's Ad link moved, with no YouTube Studio step for Jonathan.

Chartered 2026-12-09 from work-queue step 13 ("ideate how to upload these videos a bit
more automatically, automated with Claude"). The decisions and the YouTube API facts they
rest on are in [spec.md](spec.md).

## Notes

- **This map carries build tickets, deliberately.** It came through the repo's pipeline
  (grill, spec, tickets), not wayfinder, so 02 and 03 are execution, not open decisions.
  01 is a human task only Jonathan can do (his Google account).
- **Fully automatic was Jonathan's call, against the recommendation** (2026-12-09). There
  is no watch step before Public. The manifest (`scripts/youtube-manifest.json`) is the
  only gate, so a wrong row publishes a wrong video. Read spec.md's Decisions before
  softening or hardening that.
- **YouTube cannot replace a video's file.** Every swap is a new id with zero views; the
  old id goes Unlisted, never deleted. Verified in Google's docs 2026-12-09.
- **Two of the facts changed in 2026**: the separate upload quota bucket (2026-06-01) and
  the end of private-only uploads for unaudited projects (2026-11-02). A session building
  this later must re-read the revision history first.
- **Step 3's swap of the 16 English renders waits on 03.** Until then the old Kokoro
  uploads stay as they are.

## Decisions so far

_(none yet: chartered 2026-12-09.)_

## Not yet specified

- **Making it reusable beyond hindi-learning** (an MCP server or a skill), if other
  projects start publishing video. Floating: nothing asks for it yet.

## Out of scope

- Deleting videos; other channels; cloud or scheduled runs; rendering. See spec.md.
