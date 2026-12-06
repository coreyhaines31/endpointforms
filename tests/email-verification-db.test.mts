import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { sqlClient, unsafeDb } from "../src/db/client.ts";
import { newId } from "../src/db/ids.ts";
import { endpointEmailPolicies, memberships, submissions, users, workspaces } from "../src/db/schema.ts";
import { withWorkspace } from "../src/db/scoped.ts";
import { decrypt, isEncrypted } from "../src/lib/crypto/encrypt.ts";
import { createDestination, newDestinationSecret } from "../src/lib/destinations/index.ts";
import { deliverSubmission, sweepPendingEmailDeliveries } from "../src/lib/destinations/dispatch.ts";
import { runSweep } from "../src/lib/destinations/sweep.ts";
import { emailDeliveryWorkspaces } from "../src/lib/email-verification/delivery.ts";
import { getEmailSettings, saveEmailSettings } from "../src/lib/email-verification/settings.ts";
import { publicEmailVerification } from "../src/lib/email-verification/types.ts";
import { resolveEndpoint, storeSubmission, type SubmissionRecord } from "../src/lib/ingest/store.ts";
import { createEndpoint } from "../src/lib/workspaces/endpoints.ts";
import { getSubmission } from "../src/lib/workspaces/submissions.ts";
import { createVerdictApiKey } from "../src/lib/verdict/key-store.ts";
import { authenticateAccountKey } from "../src/lib/account/auth.ts";
import { handleAccountMcpRequest } from "../src/lib/account/mcp.ts";
import { getEndpoint, updateEndpoint } from "../src/lib/api/endpoints.ts";

const workspaceId = newId();
const otherWorkspaceId = newId();
const ownerId = newId();
process.env.DESTINATION_SECRETS_KEY ??= randomBytes(32).toString("base64");
let checks = 0;
const sent: Record<string, unknown>[] = [];
let providerState = "ok";
let providerSubState = "email_ok";
let providerFails = false;
let release: (() => void) | null = null;
let gate: Promise<void> | null = null;
const provider: typeof fetch = async (_url, init) => {
  checks++;
  if (gate) await gate;
  if (providerFails) return new Response("private provider failure", { status: 429 });
  return Response.json({ emails: [{ address: JSON.parse(String(init?.body)).email, email_state: providerState, email_sub_state: providerSubState }] });
};
const destination: typeof fetch = async (_url, init) => { sent.push(JSON.parse(String(init?.body))); return new Response("ok"); };
const options = { fetchImpl: destination, emailVerificationFetchImpl: provider, firstDeliveryOnly: true };

try {
  await unsafeDb.insert(workspaces).values([
    { id: workspaceId, slug: `email-${workspaceId}`, name: "Email QA" },
    { id: otherWorkspaceId, slug: `email-${otherWorkspaceId}`, name: "Other QA" },
  ]);
  await unsafeDb.insert(users).values({ id: ownerId, email: `email-${ownerId}@example.com` });
  await unsafeDb.insert(memberships).values({ id: newId(), userId: ownerId, workspaceId, role: "owner" });
  const endpoint = await createEndpoint(workspaceId, "Email QA");
  const resolved = await resolveEndpoint(endpoint.publicId);
  assert(resolved);
  const dest = await createDestination(workspaceId, endpoint.publicId, { kind: "webhook", name: "QA receiver", config: { url: "https://receiver.example.com/hook", secret: newDestinationSecret() } });
  assert(dest);
  async function submission(key = newId(), values = { email: "lead@example.com" }) {
    const record: SubmissionRecord = {
      variantId: null, schemaVersionId: null, values, rawBody: "", rawContentType: "application/json", idempotencyKey: key,
      utmSource: null, utmMedium: null, utmCampaign: null, utmTerm: null, utmContent: null, clickIds: {}, referrer: null,
      userAgent: null, ipHash: null, submittedAt: new Date(), origin: "unverified", originReasons: [],
      spamState: "clear", spamScore: 0, spamReasons: [], uploads: [], uploadsExpireAt: null,
    };
    return storeSubmission(resolved!, record);
  }
  const stateOf = async (id: string) => (await withWorkspace(workspaceId, (ws) => ws.tx.select().from(submissions).where(ws.where(submissions, eq(submissions.publicId, id)))))[0].emailVerification;
  const save = (enabled = true, blockInvalid = true) => saveEmailSettings(workspaceId, endpoint.publicId, { enabled, blockInvalid, fieldKey: "email", apiKey: "qa-only-key" });

  const off = await submission();
  await deliverSubmission(workspaceId, off.publicId, options);
  assert.equal(checks, 0);
  assert.equal(sent.length, 1);
  assert.equal("emailVerification" in (sent[0].submission as object), false);

  await save();
  const [storedPolicy] = await withWorkspace(workspaceId, (ws) => ws.tx.select().from(endpointEmailPolicies));
  assert(isEncrypted(storedPolicy.encryptedApiKey!));
  assert.throws(() => decrypt(storedPolicy.encryptedApiKey!, otherWorkspaceId));
  assert.equal(JSON.stringify(await getEmailSettings(workspaceId, resolved.id)).includes("qa-only-key"), false);
  assert.equal((await getEmailSettings(otherWorkspaceId, resolved.id)).hasApiKey, false);
  assert.equal(await saveEmailSettings(otherWorkspaceId, endpoint.publicId, { enabled: false, fieldKey: "email", blockInvalid: false }), false);
  assert.equal((await withWorkspace(otherWorkspaceId, (ws) => ws.tx.select().from(endpointEmailPolicies))).length, 0);

  providerState = "email_invalid"; providerSubState = "failed_no_mailbox";
  const invalid = await submission();
  assert.equal((await stateOf(invalid.publicId))?.status, "pending");
  await deliverSubmission(workspaceId, invalid.publicId, options);
  assert.equal(sent.length, 1);
  const held = await getSubmission(workspaceId, invalid.publicId);
  assert.equal(held?.emailVerification?.status, "invalid");
  assert.equal(held?.emailVerification?.deliveryHeld, true);
  assert.equal(held?.verdict, "awaiting");
  assert.equal(held?.spamState, "clear");
  await deliverSubmission(workspaceId, invalid.publicId, { ...options, force: true, destinationId: dest.id });
  assert.equal(sent.length, 1);
  assert.equal(checks, 1);
  const publicState = publicEmailVerification(await stateOf(invalid.publicId));
  assert.deepEqual(Object.keys(publicState!).sort(), ["checkedAt", "deliveryHeld", "fieldKey", "provider", "reason", "status"]);

  await save(true, false);
  const allowInvalid = await submission();
  await deliverSubmission(workspaceId, allowInvalid.publicId, options);
  assert.equal(sent.length, 2);
  assert.equal(((sent.at(-1)!.submission as Record<string, unknown>).emailVerification as { status: string }).status, "invalid");

  await save();
  for (const [state, sub, label] of [["ok", "email_ok", "valid"], ["risky", "is_role", "risky"], ["risky", "is_disposable", "disposable"], ["unknown", "unknown_error", "unknown"]]) {
    providerState = state; providerSubState = sub;
    const row = await submission(); const before: number = sent.length;
    await deliverSubmission(workspaceId, row.publicId, options);
    assert.equal((await stateOf(row.publicId))?.status, label);
    assert.equal(sent.length, before + 1);
  }
  providerFails = true;
  const outage = await submission();
  await deliverSubmission(workspaceId, outage.publicId, options);
  assert.equal((await stateOf(outage.publicId))?.status, "unknown");
  assert.equal((await stateOf(outage.publicId))?.dispatched, true);
  providerFails = false; providerState = "ok"; providerSubState = "email_ok";

  const missing = await submission(newId(), { email: "not-an-email" });
  const priorChecks = checks;
  await deliverSubmission(workspaceId, missing.publicId, options);
  assert.equal(checks, priorChecks);
  assert.equal((await stateOf(missing.publicId))?.reason, "missing_email");

  const changed = await submission();
  await save(false);
  await deliverSubmission(workspaceId, changed.publicId, options);
  assert.equal(checks, priorChecks);
  assert.equal((await stateOf(changed.publicId))?.reason, "settings_changed");

  await save();
  const concurrent = await submission();
  gate = new Promise<void>((resolve) => { release = resolve; });
  const first = deliverSubmission(workspaceId, concurrent.publicId, options);
  for (let i = 0; checks === priorChecks && i < 100; i++) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(checks, priorChecks + 1);
  const beforeConcurrent = sent.length;
  assert.equal((await deliverSubmission(workspaceId, concurrent.publicId, options)).skipped, 1);
  release!(); gate = null;
  await first;
  assert.equal(sent.length, beforeConcurrent + 1);
  await deliverSubmission(workspaceId, concurrent.publicId, options);
  assert.equal(sent.length, beforeConcurrent + 1);
  assert.equal(checks, priorChecks + 1);

  const key = newId();
  const original = await submission(key);
  const duplicate = await submission(key);
  assert.equal(duplicate.publicId, original.publicId);
  assert.equal(duplicate.duplicate, true);
  const initial = (await stateOf(original.publicId))!;
  await withWorkspace(workspaceId, (ws) => ws.tx.update(submissions).set({ createdAt: new Date(Date.now() - 120_000), emailVerification: { ...initial, leaseId: "abandoned", leaseUntil: new Date(Date.now() - 1_000).toISOString() } }).where(ws.where(submissions, eq(submissions.id, original.id))));
  assert((await emailDeliveryWorkspaces(new Date(), 10)).includes(workspaceId));
  const beforeRecovery = sent.length;
  const beforeRecoveryChecks = checks;
  await runSweep(options);
  assert.equal(sent.length, beforeRecovery + 1);
  assert.equal(checks, beforeRecoveryChecks + 1);
  assert.equal((await stateOf(original.publicId))?.dispatched, true);
  const settled = (await stateOf(original.publicId))!;
  await withWorkspace(workspaceId, (ws) => ws.tx.update(submissions).set({ emailVerification: { ...settled, dispatched: false } }).where(ws.where(submissions, eq(submissions.id, original.id))));
  await sweepPendingEmailDeliveries(workspaceId, options);
  assert.equal(sent.length, beforeRecovery + 1);
  assert.equal(checks, beforeRecoveryChecks + 1);
  assert.equal((await stateOf(original.publicId))?.dispatched, true);
  const accountKey = await createVerdictApiKey({ workspaceId, createdByUserId: ownerId, label: "Email QA", scopes: ["endpoints:read", "endpoints:write"] });
  const ctx = { caller: await authenticateAccountKey(accountKey.key) };
  assert.equal((await getEndpoint(ctx, endpoint.publicId)).email_verification?.hasApiKey, true);
  await assert.rejects(updateEndpoint({ caller: { ...ctx.caller, scopes: ["endpoints:read"] } }, endpoint.publicId, { email_verification: { enabled: false, fieldKey: "email", blockInvalid: true } }), { code: "forbidden" });
  for (const confirm of [false, true]) {
    const response = await handleAccountMcpRequest(new Request("http://localhost/api/mcp", {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${accountKey.key}` },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "update_endpoint", arguments: { endpoint_id: endpoint.publicId, email_verification: { enabled: false, fieldKey: "email", blockInvalid: true, apiKey: "qa-private-preview-key" }, confirm } } }),
    }));
    const reply = await response.text();
    assert.equal(reply.includes("qa-private-preview-key"), false);
    assert.equal(reply.includes("confirmation_required"), !confirm);
    assert.equal((await getEmailSettings(workspaceId, resolved.id)).enabled, !confirm);
  }
} finally {
  await unsafeDb.delete(workspaces).where(eq(workspaces.id, workspaceId));
  await unsafeDb.delete(workspaces).where(eq(workspaces.id, otherWorkspaceId));
  await unsafeDb.delete(users).where(eq(users.id, ownerId));
  await sqlClient.end();
}
console.log("PASS email verification database: opt-in, encryption, RLS, holds, consent to forwarding, fail-open and concurrency");
