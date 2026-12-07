# Environment improvements (pit of success)

- 2026-12-07: **Skill updates break the authoring bundle.** Twice now (`e242e50` 2026-08-27 with `AUTHORING.md`, `e3fb080` 2026-12-07 with `GLOSSARY-FORMAT.md`) `skills update` deleted a teach file that `scripts/bundle-authoring-assets.ts` reads. Candidate: vendor every bundled teach doc into `lessons/` (as `AUTHORING.md` already is), so the CLI cannot reach the product prompt. Status: offered to Jonathan.
