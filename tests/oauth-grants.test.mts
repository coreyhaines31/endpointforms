import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { eq, inArray } from "drizzle-orm";

import { sqlClient, unsafeDb } from "../src/db/client.ts";
import { newId } from "../src/db/ids.ts";
import { memberships, oauthClients, oauthRequests, users, workspaces } from "../src/db/schema.ts";
import { registerOAuthClient } from "../src/lib/oauth/clients.ts";
import { connectorResource } from "../src/lib/oauth/config.ts";
import { activeGrant, approveAuthorization, beginAuthorization, denyAuthorization, listOAuthGrants, readAuthorization, revokeOAuthGrant } from "../src/lib/oauth/grants.ts";

const issuer = "https://app.forms.test";
const userIds = [newId(), newId(), newId(), newId()];
const workspaceIds = [newId(), newId()];
let clientId = "";
let clientRowId = "";
const workspaceSlugs = workspaceIds.map((id, i) => `oauth-grants-${i}-${id.slice(-12)}`);
before(async () => {
  await unsafeDb.insert(users).values(userIds.map((id, i) => ({ id, email: `${id}@oauth-grants.test`, emailVerified: i === 3 ? null : new Date() })));
  await unsafeDb.insert(workspaces).values(workspaceIds.map((id, i) => ({ id, slug: workspaceSlugs[i], name: `Fixture ${i}` })));
  await unsafeDb.insert(memberships).values(workspaceIds.map((workspaceId, i) => ({ id: newId(), workspaceId, userId: userIds[i], role: "owner" as const })));
  const client = await registerOAuthClient({ client_name: "Grant test client", redirect_uris: ["https://client.example.com/callback"] });
  clientId = client.clientId;
  clientRowId = client.id;
});
after(async () => {
  const owned = await unsafeDb.select({ id: memberships.workspaceId }).from(memberships).where(inArray(memberships.userId, userIds));
  const ids = [...new Set([...workspaceIds, ...owned.map((entry) => entry.id)])];
  await unsafeDb.delete(workspaces).where(inArray(workspaces.id, ids));
  await unsafeDb.delete(users).where(inArray(users.id, userIds));
  if (clientRowId) await unsafeDb.delete(oauthClients).where(eq(oauthClients.id, clientRowId));
  await sqlClient.end();
});
function parameters(extra: Record<string, string> = {}) {
  return new URLSearchParams({ client_id: clientId, redirect_uri: "https://client.example.com/callback", response_type: "code",
    resource: connectorResource(issuer), code_challenge: "a".repeat(43), code_challenge_method: "S256", state: "fixture-state", ...extra });
}

test("requests bind a browser secret and require the registered redirect, resource and PKCE", async () => {
  const request = await beginAuthorization(parameters(), issuer);
  assert.equal((await readAuthorization(request.id, request.browserSecret)).client.clientId, clientId);
  await assert.rejects(() => readAuthorization(request.id, "forged-browser-secret"));
  await assert.rejects(() => readAuthorization(request.id, undefined));
  const overrides: Record<string, string>[] = [{ redirect_uri: "https://attacker.example.com/callback" }, { resource: "https://other.example.com/mcp" },
    { code_challenge_method: "plain" }, { scope: "keys:write" }];
  for (const override of overrides) {
    await assert.rejects(() => beginAuthorization(parameters(override), issuer));
  }
  const duplicates = parameters();
  duplicates.append("client_id", "another");
  await assert.rejects(() => beginAuthorization(duplicates, issuer));
  assert.equal((await readAuthorization(request.id, request.browserSecret)).parameters.state, "fixture-state");
});

test("consent enforces verified owners and cannot select another workspace", async () => {
  const request = await beginAuthorization(parameters(), issuer);
  await assert.rejects(() => approveAuthorization(request.id, request.browserSecret, userIds[0], { workspace: workspaceSlugs[1] }, issuer));
  await assert.rejects(() => approveAuthorization(request.id, request.browserSecret, userIds[3], {}, issuer));
  const { grant } = await approveAuthorization(request.id, request.browserSecret, userIds[0], { workspace: workspaceSlugs[0] }, issuer);
  assert.equal(grant.workspaceId, workspaceIds[0]);
  assert.deepEqual(grant.scopes, ["endpoints:read", "endpoints:write"]);
  await assert.rejects(() => approveAuthorization(request.id, request.browserSecret, userIds[0], {}, issuer));
  assert.equal((await activeGrant(grant.id, connectorResource(issuer)))?.workspaceSlug, workspaceSlugs[0]);
  assert.equal((await listOAuthGrants(workspaceIds[0])).some((entry) => entry.id === grant.id), true);
  assert.deepEqual(await listOAuthGrants(workspaceIds[1]), []);
  assert.equal(await revokeOAuthGrant(workspaceIds[1], grant.id), false);
  assert.notEqual(await activeGrant(grant.id, connectorResource(issuer)), null);
  await unsafeDb.update(memberships).set({ role: "member" }).where(eq(memberships.workspaceId, workspaceIds[0]));
  assert.equal(await activeGrant(grant.id, connectorResource(issuer)), null);
  await unsafeDb.update(memberships).set({ role: "owner" }).where(eq(memberships.workspaceId, workspaceIds[0]));
  assert.notEqual(await activeGrant(grant.id, connectorResource(issuer)), null);
  assert.equal(await revokeOAuthGrant(workspaceIds[0], grant.id), true);
  assert.equal(await activeGrant(grant.id, connectorResource(issuer)), null);
});

test("concurrent first-time connections create one workspace and keep requests single use", async () => {
  const requests = await Promise.all([beginAuthorization(parameters(), issuer), beginAuthorization(parameters(), issuer)]);
  const results = await Promise.all(requests.map((request) => approveAuthorization(request.id, request.browserSecret, userIds[2], { companyName: "Fresh company" }, issuer)));
  assert.equal(results[0].grant.workspaceId, results[1].grant.workspaceId);
  const owned = await unsafeDb.select().from(memberships).where(eq(memberships.userId, userIds[2]));
  assert.equal(owned.length, 1);
  const pending = await beginAuthorization(parameters(), issuer);
  const denied = await denyAuthorization(pending.id, pending.browserSecret);
  assert.equal(denied.state, "fixture-state");
  await assert.rejects(() => readAuthorization(pending.id, pending.browserSecret));
  const expired = await beginAuthorization(parameters(), issuer);
  await unsafeDb.update(oauthRequests).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(oauthRequests.id, expired.id));
  await assert.rejects(() => approveAuthorization(expired.id, expired.browserSecret, userIds[2], {}, issuer));
});
