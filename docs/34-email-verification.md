# Optional Truelist email verification

Each endpoint can verify one submitted field with the customer's Truelist API key.
Configure **Email verification** on its endpoint page: exact field name, API key,
enable switch, and an optional invalid-only destination hold. Verification is off
by default. Enabling shares that field with Truelist and uses the customer's allowance.

Submissions are accepted and saved before any Truelist request. Verification runs
in the existing post-response delivery path, before destinations. It never changes
spam, provenance or sales outcomes, and never deletes or rejects a submission.

| Result | Meaning | Destination behavior |
| --- | --- | --- |
| `pending` | Check has not completed | Wait for the check |
| `valid` | Truelist reports deliverable | Forward |
| `risky` | Risky, role or catch-all address | Forward |
| `disposable` | Disposable provider | Forward |
| `invalid` | Truelist reports not deliverable | Hold only when explicitly enabled |
| `unknown` | Missing field, unavailable key, timeout, provider error or unreadable result | Forward |

Results are stored and reused on retries and redelivery. Redelivery does not bypass
an invalid-address hold. Changing or disabling settings applies to new submissions;
historical results remain, and an already-running check may finish. A pending check
whose configuration changed becomes unknown without using the new credential.
Saving identical settings does not invalidate pending checks.

## API and agents

`GET /api/v1/endpoints/{id}` returns redacted `email_verification` settings.
`PATCH /api/v1/endpoints/{id}` accepts:

```json
{
  "email_verification": {
    "enabled": true,
    "fieldKey": "email",
    "blockInvalid": false,
    "apiKey": "<your-private-Truelist-key>"
  }
}
```

`enabled`, `fieldKey` and `blockInvalid` are required together. Omit or leave
`apiKey` blank to keep it. Set `removeApiKey: true` while disabled to remove it.
Requires `endpoints:write`. Read responses contain only `hasApiKey`, never the key.
The account MCP `update_endpoint` tool supports the same object and requires its
normal confirmation preview before verification settings change. Preview text and
structured results never contain the key. The CLI reads the added result metadata
through its existing submission commands; configure verification through the UI,
REST or MCP.

Submission API responses expose `email_verification`, with `provider`, `status`,
`fieldKey`, `checkedAt`, `reason` and `deliveryHeld`; legacy/off submissions use null.
JSON/CSV exports include these results. Enabled submissions add `emailVerification`
to the destination payload's `submission` object. Legacy/off payloads are unchanged.

## Storage and operations

Migration `0013_email_verification` adds a tenant-scoped policy table and nullable
submission metadata. Both ordinary scoping and forced RLS protect policies. Keys
use the existing workspace-bound AES-GCM encryption with `DESTINATION_SECRETS_KEY`.
No key or raw provider response is included in submission metadata or logs.

The provider URL is fixed HTTPS. One address travels in a JSON POST body, not a
query string. Redirects are refused; the deadline is five seconds and response
reads are capped at 16 KiB. A single matching response address is required.
No address correction is applied automatically. Errors fail open as unknown.

A persisted 90-second lease serializes checks and delivery. The existing delivery
sweep discovers checks interrupted after acceptance, including expired leases and
checked results whose delivery had not finished. Recovery only starts destinations
without an attempt; existing pending/failed attempts follow their normal recovery.
The next submission also performs a bounded recovery sweep. This uses the existing
cron rather than adding a job runner; deployments must keep their delivery cron.
An interruption after an external request but before its result is saved can repeat
that verification; destination delivery retains its existing at-least-once contract.

Roll back application code first. The additive schema can remain, or use
`drizzle/rollback/0013_email_verification.sql` to remove the policy table and stored
results. Schema rollback destroys keys/results; submission values remain.
