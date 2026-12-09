---
type: task
blocked_by: []
claimed_by: cos-step-14
claimed_at: 2026-12-09T08:50:45+02:00
---
# Google Cloud project and the channel's first sign-in

## Question

The publish script needs an OAuth client for a Google Cloud project with the YouTube Data
API v3 enabled, and a refresh token for the YWAM Potch channel (ywampotch@gmail.com). Only
Jonathan can create these: they belong to his Google accounts. See [spec.md](../spec.md).

What he does, once (about 10 minutes):

1. console.cloud.google.com, new project (or an existing one), APIs and Services, enable "YouTube Data API v3": the API shows Enabled.
2. Google Auth Platform, Audience: user type External, add ywampotch@gmail.com as a test user, then Publish app so the status reads "In production": refresh tokens then stop expiring after 7 days.
3. Data Access: add scopes `youtube.upload` and `youtube`: both listed as sensitive scopes.
4. Clients, Create client, type Desktop app, download the JSON: a `client_secret_*.json` file.
5. Save it as `%APPDATA%\ywampotch-youtube\client_secret.json` (outside the repo): the agent never reads its contents.
6. After ticket 02 is built, run `pnpm youtube:auth`, sign in as the channel account, click past "Google hasn't verified this app": the script reports "token saved" and writes `token.json` beside the client file.

## Done when

- `%APPDATA%\ywampotch-youtube\client_secret.json` exists (checked by the agent by file size,
  never by reading it).
- `pnpm youtube:auth` has run once and `pnpm youtube:publish --check` lists the channel's
  title and upload count, proving the token works.
- The project id (not the secret) and the date are recorded in the Answer.
