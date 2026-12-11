import assert from "node:assert/strict";
import { after, test } from "node:test";
import { inArray } from "drizzle-orm";

import { sqlClient, unsafeDb } from "../src/db/client.ts";
import { newId } from "../src/db/ids.ts";
import { oauthClients } from "../src/db/schema.ts";
import { registerOAuthClient, resolveOAuthClient } from "../src/lib/oauth/clients.ts";

const created: string[] = [];
after(async () => {
  if (created.length) await unsafeDb.delete(oauthClients).where(inArray(oauthClients.clientId, created));
  await sqlClient.end();
});

test("public-client registration validates redirects and the supported grant types", async () => {
  const client = await registerOAuthClient({ client_name: "Fixture client", redirect_uris: ["https://client.example.com/callback"], grant_types: ["authorization_code"] });
  created.push(client.clientId);
  assert.deepEqual(client.grantTypes, ["authorization_code"]);
  for (const input of [
    { redirect_uris: ["javascript:alert(1)"] },
    { redirect_uris: ["http://remote.example.com/callback"] },
    { redirect_uris: ["https://client.example.com/callback"], grant_types: ["refresh_token"] },
    { redirect_uris: ["https://client.example.com/callback"], token_endpoint_auth_method: "client_secret_post" },
  ]) await assert.rejects(() => registerOAuthClient(input));
});

test("CIMD validates identity, negotiates none authentication and caches the validated document", async () => {
  const clientId = `https://client.example.com/metadata/${newId()}.json`;
  created.push(clientId);
  let requests = 0;
  const fetchImpl: typeof fetch = async (_input, init) => {
    requests++;
    assert.equal(init?.redirect, "manual");
    return Response.json({ client_id: clientId, client_name: "Fixture CIMD", redirect_uris: ["https://client.example.com/callback"],
      token_endpoint_auth_method: "private_key_jwt", token_endpoint_auth_methods_supported: ["private_key_jwt", "none"] },
    { headers: { "cache-control": "max-age=60" } });
  };
  const client = await resolveOAuthClient(clientId, { fetchImpl });
  assert.equal(client.name, "Fixture CIMD");
  assert.deepEqual(client.redirectUris, ["https://client.example.com/callback"]);
  assert.equal((await resolveOAuthClient(clientId, { fetchImpl })).id, client.id);
  assert.equal(requests, 1);
});

test("private client URLs, mismatched identities, redirects and oversized metadata are refused", async () => {
  let privateRequests = 0;
  const neverFetch: typeof fetch = async () => { privateRequests++; throw new Error("Unexpected request"); };
  for (const id of ["https://127.0.0.1/client.json", "https://169.254.169.254/client.json", "https://localhost/client.json", "http://client.example.com/client.json"]) {
    await assert.rejects(() => resolveOAuthClient(id, { fetchImpl: neverFetch }));
  }
  assert.equal(privateRequests, 0);
  for (const mode of ["identity", "auth", "redirect", "large"]) {
    const id = `https://client.example.com/metadata/${newId()}.json`;
    const document = { client_id: mode === "identity" ? "https://other.example.com/client.json" : id,
      client_name: mode === "large" ? "x".repeat(66_000) : "Fixture", redirect_uris: ["https://client.example.com/callback"],
      token_endpoint_auth_method: mode === "auth" ? "private_key_jwt" : "none" };
    const fetchImpl: typeof fetch = async () => mode === "redirect"
      ? new Response(null, { status: 302, headers: { location: "http://127.0.0.1/private" } }) : Response.json(document);
    await assert.rejects(() => resolveOAuthClient(id, { fetchImpl }), mode);
  }
});
