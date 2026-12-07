---
type: task
blocked_by: [07]
---
# Authorize the PostHog MCP connector

> `/wayfinder .plan/maps/ui-overhaul/tickets/08-authorize-posthog-mcp.md`

## Question

HITL setup, same shape as ticket 01. The claude.ai PostHog connector already exists
but is unauthenticated, and no agent can run the OAuth flow for the human. It matters
because with it ticket 13 is largely AFK (an agent queries events and recordings
directly); without it, 13 is a human trawling dashboards.

## Todo

- [x] In **claude.ai connector settings**, authorize the PostHog connector against
      ticket 07's project. Not `claude mcp`; this one is a claude.ai connector.
- [x] Confirm it points at the **EU** instance, not the US default.
- [x] In a fresh session, list projects and query any event. Authenticated but empty
      is a pass until ticket 10 ships; an auth error is not.

## Done when

The tools are callable against the EU project in a fresh session, and the Answer
names which came back and which are read-only or missing.

## Answer

Authorized, and in use since September 2026. Recorded 2026-12-07 from the repo's own
record, **read, not re-run**: this session did not call PostHog.

- **It reaches the EU project.** Agents have queried project `264778` on
  `eu.posthog.com` directly: the auth-refresh retry was "verified 2026-09-21 against
  PostHog project 264778" (`75ad095`), the old-tabs finding "verified 2026-12-02 from
  PostHog inbox report 3a4f662a", and `384cd03` (2026-12-02, "fix: findings from
  scouting PostHog data") quotes event counts from 2026-11-08 to 2026-12-01. All three
  are in `docs/agents/project-context.md`, section "Analytics: PostHog".
- **What it exposes.** The claude.ai PostHog connector presents one `exec` tool that
  routes to PostHog commands (query, `execute-sql`, session-recording, error-tracking,
  inbox and many more). That is from the tool listing in this session, not a call.
- **The one standing restriction is billing, not access.** `project-context.md`
  (`7eaee10`, 2026-12-02): never trigger a Self-driving scout (`scout-run-now`), because
  each run bills the owner's credits; query the data directly instead.
- **Not established:** which individual commands are read-only versus writing. Nobody
  recorded it and this session did not probe it.
