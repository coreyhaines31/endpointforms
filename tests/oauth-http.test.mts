import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import OAuth2Server from "@node-oauth/oauth2-server";
import { eq, inArray } from "drizzle-orm";

import { sqlClient, unsafeDb } from "../src/db/client.ts";
import { newId } from "../src/db/ids.ts";
import { memberships, oauthClients, users, workspaces } from "../src/db/schema.ts";
import { createVerdictApiKey } from "../src/lib/verdict/key-store.ts";
import { handleConnectorRequest } from "../src/lib/oauth/connector.ts";
import { connectorResource } from "../src/lib/oauth/config.ts";
import { approveAuthorization } from "../src/lib/oauth/grants.ts";
import { authorizationMetadata, handleOAuthAuthorization, handleOAuthRegistration, handleOAuthRevocation, handleOAuthToken, resourceMetadata } from "../src/lib/oauth/http.ts";
import { createOAuthServer } from "../src/lib/oauth/model.ts";

const issuer = "https://app.forms.test";
const resource = connectorResource(issuer);
const options = { issuer, renderDomain: "forms.test", appUrl: issuer };
const ownerId = newId();
const workspaceId = newId();
const registered: string[] = [];
let clientId = "";
let apiKey = "";
before(async () => {
  await unsafeDb.insert(users).values({ id: ownerId, email: `${ownerId}@oauth-http.test`, emailVerified: new Date() });
  await unsafeDb.insert(workspaces).values({ id: workspaceId, slug: `oauth-http-${workspaceId.slice(-12)}`, name: "HTTP fixture" });
  await unsafeDb.insert(memberships).values({ id: newId(), workspaceId, userId: ownerId, role: "owner" });
  apiKey = (await createVerdictApiKey({ workspaceId, createdByUserId: ownerId, label: "HTTP control", scopes: ["endpoints:read", "endpoints:write"] })).key;
  const response = await handleOAuthRegistration(new Request(`${issuer}/api/oauth/register`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_name: "HTTP fixture", redirect_uris: ["https://client.example.com/callback"] }) }));
  assert.equal(response.status, 201);
  clientId = (await response.json()).client_id;
  registered.push(clientId);
});
after(async () => {
  await unsafeDb.delete(workspaces).where(eq(workspaces.id, workspaceId));
  await unsafeDb.delete(users).where(eq(users.id, ownerId));
  if (registered.length) await unsafeDb.delete(oauthClients).where(inArray(oauthClients.clientId, registered));
  await sqlClient.end();
});
function formRequest(path: string, body: Record<string, string>) {
  return new Request(`${issuer}${path}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body) });
}
async function authorizedCode(scope = "endpoints:read endpoints:write") {
  const verifier = randomBytes(32).toString("base64url");
  const parameters = new URLSearchParams({ client_id: clientId, redirect_uri: "https://client.example.com/callback", resource, response_type: "code", scope,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", state: "http-fixture" });
  const response = await handleOAuthAuthorization(new Request(`${issuer}/api/oauth/authorize?${parameters}`), options);
  assert.equal(response.status, 302);
  assert.match(response.headers.get("set-cookie") ?? "", /HttpOnly; SameSite=Lax; Secure/);
  const browserSecret = response.headers.get("set-cookie")!.split(";")[0].split("=")[1];
  const requestId = new URL(response.headers.get("location")!).pathname.split("/").pop()!;
  const approved = await approveAuthorization(requestId, browserSecret, ownerId, {}, issuer);
  const code = await createOAuthServer(resource, clientId).authorize(new OAuth2Server.Request({ method: "GET", headers: {}, query: Object.fromEntries(parameters) }), new OAuth2Server.Response(),
    { authenticateHandler: { handle: async () => ({ grantId: approved.grant.id }) } });
  return { code: code.authorizationCode, verifier };
}
async function token(scope?: string) {
  const { code, verifier } = await authorizedCode(scope);
  const response = await handleOAuthToken(formRequest("/api/oauth/token", { grant_type: "authorization_code", client_id: clientId, code, code_verifier: verifier,
    redirect_uri: "https://client.example.com/callback", resource }), options);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return response.json() as Promise<{ access_token: string; refresh_token: string; scope: string }>;
}
async function rpc(method: string, params: Record<string, unknown> = {}, bearer?: string) {
  return handleConnectorRequest(new Request(resource, { method: "POST", headers: { "content-type": "application/json", ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }), options);
}

test("metadata discovery points to the canonical issuer and unauthenticated requests receive a challenge", async () => {
  assert.equal(resourceMetadata(issuer).resource, resource);
  assert.equal(authorizationMetadata(issuer).issuer, issuer);
  assert.deepEqual(authorizationMetadata(issuer).code_challenge_methods_supported, ["S256"]);
  const response = await rpc("initialize");
  assert.equal(response.status, 401);
  assert.match(response.headers.get("www-authenticate") ?? "", /resource_metadata="https:\/\/app.forms.test\//);
  assert.equal((await rpc("initialize", {}, apiKey)).status, 401);
});

test("OAuth clients can create a form without receiving API keys or code-signin tools", async () => {
  const granted = await token();
  const tools = (await (await rpc("tools/list", {}, granted.access_token)).json()).result.tools;
  assert.equal(tools.some((tool: { name: string }) => tool.name === "create_form"), true);
  for (const name of ["start_signup", "verify_signup", "create_api_key"]) {
    assert.equal(tools.some((tool: { name: string }) => tool.name === name), false);
    const result = await (await rpc("tools/call", { name, arguments: {} }, granted.access_token)).json();
    assert.equal(result.result.structuredContent.code, "unknown_tool");
  }
  const response = await rpc("tools/call", { name: "create_form", arguments: { name: "Project enquiry", document: { formatVersion: 1, fields: [{ key: "email", type: "email", required: true }] } } }, granted.access_token);
  const form = (await response.json()).result;
  assert.equal(response.status, 200);
  assert.equal(form.isError, false);
  assert.equal(form.structuredContent.form.snippets.length, 4);
  const denied = await rpc("tools/call", { name: "list_submissions", arguments: {} }, granted.access_token);
  assert.equal(denied.status, 403);
  assert.match(denied.headers.get("www-authenticate") ?? "", /scope="submissions:read"/);
  assert.ok((await denied.json()).result._meta["mcp/www_authenticate"]);
  const withLeads = await token("endpoints:read endpoints:write submissions:read");
  assert.equal((await rpc("tools/call", { name: "list_submissions", arguments: {} }, withLeads.access_token)).status, 200);
});

test("token exchange checks resource, rejects duplicate parameters, rotates and honors revocation", async () => {
  const code = await authorizedCode();
  const body = { grant_type: "authorization_code", client_id: clientId, code: code.code, code_verifier: code.verifier, redirect_uri: "https://client.example.com/callback" };
  assert.equal((await handleOAuthToken(formRequest("/api/oauth/token", body), options)).status, 400);
  assert.equal((await handleOAuthToken(formRequest("/api/oauth/token", { ...body, resource: "https://other.example.com/mcp" }), options)).status, 400);
  const duplicate = new URLSearchParams({ ...body, resource });
  duplicate.append("client_id", "other");
  assert.equal((await handleOAuthToken(new Request(`${issuer}/api/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: duplicate }), options)).status, 400);
  const response = await handleOAuthToken(formRequest("/api/oauth/token", { ...body, resource }), options);
  assert.equal(response.status, 200);
  const original = await response.json();
  const refreshed = await handleOAuthToken(formRequest("/api/oauth/token", { grant_type: "refresh_token", client_id: clientId, refresh_token: original.refresh_token, resource }), options);
  assert.equal(refreshed.status, 200);
  const fresh = await refreshed.json();
  assert.notEqual(fresh.refresh_token, original.refresh_token);
  assert.equal((await rpc("initialize", {}, fresh.access_token)).status, 200);
  assert.equal((await handleOAuthRevocation(formRequest("/api/oauth/revoke", { token: fresh.refresh_token, client_id: clientId }), options)).status, 200);
  assert.equal((await rpc("initialize", {}, fresh.access_token)).status, 401);
});
