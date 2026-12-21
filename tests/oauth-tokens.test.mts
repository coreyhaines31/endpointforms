import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import OAuth2Server from "@node-oauth/oauth2-server";
import { and, eq, inArray } from "drizzle-orm";

import { sqlClient, unsafeDb } from "../src/db/client.ts";
import { newId } from "../src/db/ids.ts";
import { memberships, oauthClients, oauthCredentials, users, workspaces } from "../src/db/schema.ts";
import { registerOAuthClient } from "../src/lib/oauth/clients.ts";
import { connectorResource } from "../src/lib/oauth/config.ts";
import { approveAuthorization, beginAuthorization } from "../src/lib/oauth/grants.ts";
import { authenticateOAuthAccess, createOAuthServer, revokeOAuthToken } from "../src/lib/oauth/model.ts";

const issuer = "https://app.forms.test";
const resource = connectorResource(issuer);
const ownerId = newId();
const workspaceId = newId();
const clientIds: string[] = [];
let clientId = "";
let otherClientId = "";
const callback = "https://client.example.com/callback";
before(async () => {
  await unsafeDb.insert(users).values({ id: ownerId, email: `${ownerId}@oauth-tokens.test`, emailVerified: new Date() });
  await unsafeDb.insert(workspaces).values({ id: workspaceId, slug: `oauth-tokens-${workspaceId.slice(-12)}`, name: "Token fixture" });
  await unsafeDb.insert(memberships).values({ id: newId(), workspaceId, userId: ownerId, role: "owner" });
  for (let i = 0; i < 2; i++) clientIds.push((await registerOAuthClient({ client_name: `Token client ${i}`, redirect_uris: [callback] })).clientId);
  [clientId, otherClientId] = clientIds;
});
after(async () => {
  await unsafeDb.delete(workspaces).where(eq(workspaces.id, workspaceId));
  await unsafeDb.delete(users).where(eq(users.id, ownerId));
  if (clientIds.length) await unsafeDb.delete(oauthClients).where(inArray(oauthClients.clientId, clientIds));
  await sqlClient.end();
});

async function flow(scope = "endpoints:read endpoints:write") {
  const verifier = randomBytes(32).toString("base64url");
  const parameters = new URLSearchParams({ client_id: clientId, redirect_uri: callback, resource, response_type: "code",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", state: "token-fixture-state", scope });
  const request = await beginAuthorization(parameters, issuer);
  const approved = await approveAuthorization(request.id, request.browserSecret, ownerId, {}, issuer);
  const server = createOAuthServer(resource, clientId);
  const response = new OAuth2Server.Response();
  const code = await server.authorize(new OAuth2Server.Request({ method: "GET", headers: {}, query: Object.fromEntries(parameters) }), response,
    { authenticateHandler: { handle: async () => ({ grantId: approved.grant.id }) } });
  assert.equal(new URL(response.headers?.location ?? "").searchParams.get("state"), "token-fixture-state");
  return { server, code: code.authorizationCode, verifier, grantId: approved.grant.id };
}
async function exchange(fixture: Awaited<ReturnType<typeof flow>>, overrides: Record<string, string> = {}) {
  return fixture.server.token(tokenRequest({ grant_type: "authorization_code", client_id: clientId, code: fixture.code,
    redirect_uri: callback, code_verifier: fixture.verifier, ...overrides }), new OAuth2Server.Response());
}
async function refresh(raw: string, scope?: string) {
  return createOAuthServer(resource, clientId).token(tokenRequest({ grant_type: "refresh_token", client_id: clientId,
    refresh_token: raw, ...(scope ? { scope } : {}) }), new OAuth2Server.Response());
}
function tokenRequest(body: Record<string, string>) {
  return new OAuth2Server.Request({ method: "POST", query: {}, body,
    headers: { "content-type": "application/x-www-form-urlencoded", "content-length": String(Buffer.byteLength(new URLSearchParams(body).toString())) } });
}

test("PKCE code exchange produces hashed, audience-bound credentials and rejects replay", async () => {
  const f = await flow();
  const token = await exchange(f);
  assert.match(token.accessToken, /^efo\./);
  assert.match(token.refreshToken ?? "", /^efr\./);
  assert.equal((await authenticateOAuthAccess(token.accessToken, resource)).workspaceId, workspaceId);
  const stored = JSON.stringify(await unsafeDb.select().from(oauthCredentials).where(eq(oauthCredentials.grantId, f.grantId)));
  assert.equal(stored.includes(token.accessToken), false);
  assert.equal(stored.includes(token.refreshToken ?? "missing"), false);
  assert.equal(stored.includes(f.code), false);
  await assert.rejects(() => authenticateOAuthAccess(token.accessToken, "https://other.example.com/mcp"));
  await assert.rejects(() => exchange(f));
  await assert.rejects(() => authenticateOAuthAccess(token.accessToken, resource));
});

test("wrong verifier or redirect cannot redeem a code; another client cannot consume it", async () => {
  const wrongVerifier = await flow();
  await assert.rejects(() => exchange(wrongVerifier, { code_verifier: "b".repeat(43) }));
  await assert.rejects(() => exchange(wrongVerifier));
  const wrongRedirect = await flow();
  await assert.rejects(() => exchange(wrongRedirect, { redirect_uri: "https://attacker.example.com/callback" }));
  const otherClient = await flow();
  await assert.rejects(() => exchange({ ...otherClient, server: createOAuthServer(resource, otherClientId) }, { client_id: otherClientId }));
  assert.equal((await authenticateOAuthAccess((await exchange(otherClient)).accessToken, resource)).workspaceId, workspaceId);
  const concurrent = await flow();
  const results = await Promise.allSettled([exchange(concurrent), exchange(concurrent)]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length <= 1, true);
});

test("refresh tokens rotate, cannot broaden scopes and revoke the grant on reuse", async () => {
  const token = await exchange(await flow());
  const narrow = await refresh(token.refreshToken!, "endpoints:read");
  assert.notEqual(narrow.refreshToken, token.refreshToken);
  assert.deepEqual((await authenticateOAuthAccess(narrow.accessToken, resource)).scopes, ["endpoints:read"]);
  await assert.rejects(() => refresh(narrow.refreshToken!, "endpoints:read endpoints:write"));
  const next = await refresh(narrow.refreshToken!);
  assert.deepEqual((await authenticateOAuthAccess(next.accessToken, resource)).scopes, ["endpoints:read"]);
  await assert.rejects(() => refresh(token.refreshToken!));
  await assert.rejects(() => authenticateOAuthAccess(next.accessToken, resource));
});

test("expiry and revocation take effect without a token cache", async () => {
  const f = await flow();
  const token = await exchange(f);
  await unsafeDb.update(oauthCredentials).set({ expiresAt: new Date(Date.now() - 1000) })
    .where(and(eq(oauthCredentials.grantId, f.grantId), eq(oauthCredentials.kind, "access")));
  await assert.rejects(() => authenticateOAuthAccess(token.accessToken, resource));
  const renewed = await refresh(token.refreshToken!);
  assert.equal((await authenticateOAuthAccess(renewed.accessToken, resource)).workspaceId, workspaceId);
  await revokeOAuthToken(renewed.accessToken, otherClientId, resource);
  assert.equal((await authenticateOAuthAccess(renewed.accessToken, resource)).workspaceId, workspaceId);
  await revokeOAuthToken(renewed.accessToken, clientId, resource);
  await assert.rejects(() => authenticateOAuthAccess(renewed.accessToken, resource));
  await assert.rejects(() => refresh(renewed.refreshToken!));
});
