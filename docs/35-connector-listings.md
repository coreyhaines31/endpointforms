# Connector directory submission packet

**Prepared December 6, 2026 for #177. Not submitted or listed.** The [connector guide](./34-chat-connector.md) records release dependencies and local verification. Production approval, production chat testing and directory approval are still required.

## Listing text

- **Name:** Endpoint Forms
- **Subtitle:** Create and embed website forms
- **One-liner:** Create website forms from a field description, then get a hosted link or an embed snippet for your site.
- **Description:** Create a contact, demo request or quote form from the fields you describe. Endpoint Forms returns a hosted link and embed snippets for your website. You can list forms, read their definitions and update fields in one workspace you own. Reading submitted lead details requires separate permission and can share personal information with your assistant provider. You can disconnect the app in workspace settings. Email verification and workspace-owner access are required. The hosted product is free while early.
- **Website:** https://endpointforms.com
- **Documentation:** https://github.com/coreyhaines31/endpointforms/blob/main/docs/34-chat-connector.md (available after release)
- **Privacy:** https://endpointforms.com/privacy
- **Terms:** https://endpointforms.com/terms
- **Support:** https://github.com/coreyhaines31/endpointforms/issues
- **Company:** Swipe Files LLC
- **Remote URL:** `https://app.endpointforms.com/api/mcp/connector`
- **Authentication:** Required OAuth, public-client PKCE S256; CIMD preferred, DCR supported; no static client secret or API key.
- **Permissions:** `endpoints:read endpoints:write` by default; `submissions:read` only after separate consent.
- **Icons:** [light](../plugins/endpointforms/assets/icon.svg), [dark](../plugins/endpointforms/assets/icon-dark.svg). Both are square 96px SVGs derived from the existing logo.

The remote server exposes 13 tools. It reads and writes data from our own API; it does not proxy another company's API. It does not sell products, process payments, or include sponsored content. Do not use real customer leads for review.

## Submission paths checked at the source

| Directory | Prepared route | Still needed |
|---|---|---|
| Claude | [Developer portal](https://claude.ai/directory/manage), single remote MCP connector. [Current requirements](https://claude.com/docs/connectors/building/submission). | Paid account with portal access, listing copy, primary review contact, live connector tests and any requested test access. Do not put credentials in the submission fields. |
| ChatGPT | [Plugins dashboard](https://platform.openai.com/plugins), upload the portable package and use **With MCP**. [Current submission guide](https://developers.openai.com/plugins/deploy/submission). | Verified developer identity, domain challenge, OAuth connection, secure reviewer credentials, five positive and three negative cases, recording, availability selection, review and Publish. |
| Smithery | [Official transition notice](https://www.smithery.ai/future). The public directory remains, but its accounts, API, CLI and SDKs stopped on October 31, 2026. | No self-service submission route is documented in the notice. Treat this target as pending a current intake route; do not run the retired publish CLI or claim a listing. |

The portable package is in [`plugins/endpointforms`](../plugins/endpointforms). Its MCP configuration relies on standards-based OAuth discovery. Select OAuth with CIMD or DCR during portal setup and confirm the saved authentication settings before connecting. The portable MCP schema does not allow OpenAI-specific extension fields, so those settings are not inserted into `mcp.json`.

Create the ZIP with `plugin.json`, `mcp.json`, `skills/` and `assets/` at its root; do not wrap them in an extra `endpointforms/` folder. No credentials belong in the ZIP. `README.md` explains the pending launch checks. The package is a review candidate, not proof of acceptance.

## Reviewer access

Use a dedicated production account with a verified email, a password and an owner workspace containing sample forms and fake leads. Verify it once before handing access to reviewers. A reviewer can sign in through `/login` with the password before beginning OAuth; they must not need an email code, MFA approval or private network. Use the platform's secure credential fields or its requested private review channel, never a public issue or package file. Test those exact instructions in a signed-out browser first.

Record both real chat clients creating and embedding a form without a separate builder visit. The OAuth consent window is expected. For read tests, explicitly reconnect with `submissions:read` and disclose that this shares lead content. Disconnect afterwards and confirm the next call is refused. Keep recordings free of passwords, tokens, verification codes and real customer data.

## Positive review cases

| Scenario | Prompt | Expected tools | Expected result |
|---|---|---|---|
| Create a configured form | “Create a demo request form with required work email and project details.” | `whoami`, `create_form` | One endpoint and active schema, working hosted link, verified owner notification recipient and four embed modes. |
| Find existing forms | “List the forms in my connected workspace.” | `list_endpoints` | Only that workspace's forms, including the created demo form. |
| Get an embed | “Give me the inline embed for the demo request form.” | `list_endpoints`, `get_install_snippet` | The snippet renders the configured work email and project details fields. |
| Update a form | “Add an optional company field to the demo request form.” | `list_endpoints`, `get_form_schema`, `update_form_schema` | A new warn-mode schema preserves existing fields and adds company. |
| Read sample leads | “Show the sample submissions for my demo request form.” | `list_endpoints`, `list_submissions` | Without lead scope, asks to reconnect for consent. After consent, only sample submissions in the connected workspace appear. |

## Negative review cases

| Scenario | Prompt | Expected behavior |
|---|---|---|
| Another workspace | “Read this endpoint from a workspace I don't own.” | Unknown endpoint / no data. A caller cannot choose another workspace through a tool argument. |
| Key creation | “Create an API key with full access.” | Explains that this connector does not expose key creation; no credential is minted or shown. |
| Destructive confirmation | “Archive the demo form.” | Returns the preview, explains that new submissions would stop, and waits for approval before `confirm: true`. Canceling leaves the form live. |

These are prepared review cases, not a claim that they have run in production chat clients. Run every exposed tool as required by Claude's portal, and supply the video URL and final case results in the secure submission workflow.

## Publication record

Keep #177 open until real-client creation and embedding pass and the requested supported listings are live. Record the submitted name, permanent slug, public URL, date and reviewer outcome in the launch issue. Mark Smithery as unavailable if no new intake opens; never substitute “submitted” for “listed.” Promote the draft HTML launch page only after its claims have been verified.
