# Build a form from chat

**Issue #177 · release candidate, December 6, 2026.** The implementation is tested locally. It has not been deployed or verified in a production Claude or ChatGPT session. No directory listing has been submitted. Keep launch copy in the [HTML review page](./reviews/177-chat-connector.html) until those checks pass.

## Connect

The OAuth connector address, after release, is:

```text
https://app.endpointforms.com/api/mcp/connector
```

In Claude, add a custom remote connector and select OAuth with Claude's client metadata document (CIMD), or automatic registration (DCR). [Claude's setup guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) covers the current controls and organization permissions. In ChatGPT, create a custom MCP connection with OAuth; follow [OpenAI's connection guide](https://developers.openai.com/api/docs/guides/custom-mcp-server) for the controls available to your account.

Sign in in Endpoint Forms' consent window, verify your email if needed, and choose a workspace you own. A verified new user can name and create their workspace in that window. Someone who already belongs to a workspace as a member must ask an owner to connect. No separate visit to the form builder is needed, and no API key or sign-in code should be pasted into chat.

Try this prompt:

> Create a demo request form with required work email and project details. Return the hosted link and the inline embed snippet.

`create_form` creates the endpoint, owner notification, schema version and active schema pointer in one transaction. Its result contains `endpoint`, `notifies` and `form: { url, version, mode, snippets }`. Snippets cover link, inline, iframe and popup. New schemas use warn mode. After an uncertain creation response, list existing endpoints before retrying; creation is not idempotent.

## Permissions and data

| Permission | Access |
|---|---|
| `endpoints:read` | Form definitions, embed snippets and endpoint statistics |
| `endpoints:write` | Create forms, update fields, archive and restore endpoints |
| `submissions:read` | Read and export submitted lead details, including personal information |

Default consent requests the two endpoint permissions. Lead content needs separate consent. OAuth never grants key creation, outcome writes or submission deletion. The connector hides signup and key-minting tools; the legacy API-key MCP at `/api/mcp` remains available for programmatic clients.

Only the selected workspace is available. Both current ownership and verified email are checked on every authenticated request. Notifications go to the verified person who authorized the connection. A model's requested action can create or change real forms; archiving and strict validation retain the existing preview-and-confirm tool behavior.

Workspace owners can disconnect an app under **Settings → Connected AI apps**. The next request using that connection is refused. Grants last at most 30 days; refresh credentials expire after 14 days of inactivity and access credentials after one hour. Credentials are hashed in the database. Refresh credentials rotate; reuse revokes the connection. Browser consent expires after 20 minutes and is bound to an HttpOnly, host-only cookie. It runs on the app host without marketing analytics.

An assistant receives the tool arguments and results for actions you request. Approving lead access can share submitted personal information with that assistant's provider. Disconnecting prevents future access; it cannot remove content already present in a chat. The privacy page describes the same behavior.

## Deployment and review

1. Keep release #173's Terms and Privacy review separate. Neither this branch nor #180 has been merged into `development` to widen that release.
2. Resolve migration ordering with #180 before a combined release. Both candidates currently use `0013`; regenerate the later migration and snapshot after the earlier one lands. Never apply one candidate's journal over the other or reuse a migration timestamp.
3. After production approval, deploy from `main` with the reviewed migration. The issuer is the existing `NEXT_PUBLIC_APP_URL` HTTPS origin. No new provider secret or worker is needed. Discovery is served at `/.well-known/oauth-authorization-server` and `/.well-known/oauth-protected-resource/api/mcp/connector`.
4. Run a fresh-user connection in Claude and ChatGPT, create and embed a form, submit sample data, reconnect for lead access, then disconnect. Save the recording and URLs. Use a workspace containing sample data only.
5. Finish the [directory packet](./35-connector-listings.md), approve its public copy, and publish the HTML page only after the production chat checks pass. Directory approval and publication are separate from custom connection testing.

## Verification evidence

`npm run verify` passed (lint, types, build and tests). A clean PostgreSQL database migrated and passed the database suite as a non-superuser without `BYPASSRLS`. Dedicated tests cover public client metadata, browser consent, PKCE, code replay, rotating refresh credentials, audience checks, scope narrowing and revocation. The existing API-key tests also pass.

Guard proofs also passed: temporarily removing audience binding, current-owner enforcement, revocation or the connector's scope challenge caused the relevant assertion to fail. Each file was restored in `finally`, and all four restored suites passed. Forward/rollback/forward migration checks passed inside a transaction that preserved the original database.

Chrome checks passed at 1440px and 390px, with light and dark consent screens: existing and new owners, membership restrictions, forged workspace selection, cancellation, actual token exchange, form creation, returned inline embeds, submitted values read back under separately approved lead access, tenant isolation and disconnecting. The MCP SDK connected, listed all 13 tools, read identity and pinged successfully, negotiating the existing `2025-06-18` protocol.

**Local proxy limitation ([#181](https://github.com/coreyhaines31/endpointforms/issues/181)):** a native form POST saved its values and returned 303, but the unchanged ingest redirect helper resolved its relative thank-you URL against Next's internal port behind Portless. The harness loaded the public thank-you URL separately. This is not a claim that the entire native redirect passed; production chat and submission checks remain required.

`npm audit --omit=dev` failed on existing dependency findings. The affected installed versions match the base lockfile; none belongs to the new OAuth library or its dependencies. Audit output is kept outside the public repository.
