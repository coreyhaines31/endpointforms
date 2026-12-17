import assert from "node:assert/strict";
import test from "node:test";

import {
  connectorResource, newOAuthSecret, oauthOrigin, parseConnectorScopes,
  requireResource, secretHash, secretMatches, validRedirectUri,
} from "../src/lib/oauth/config.ts";

test("OAuth redirects require HTTPS or loopback without credentials or fragments", () => {
  for (const uri of ["https://chatgpt.com/callback", "http://127.0.0.1:8012/callback", "http://localhost:5000/callback"]) {
    assert.equal(validRedirectUri(uri), true, uri);
  }
  for (const uri of ["https://user:secret@chatgpt.com/callback", "https://chatgpt.com/callback#code", "http://example.com/callback", "javascript:alert(1)", "//example.com/callback"]) {
    assert.equal(validRedirectUri(uri), false, uri);
  }
});

test("resource binding and scope parsing reject other audiences and key-minting permissions", () => {
  const issuer = "https://app.forms.test";
  assert.equal(requireResource("https://APP.FORMS.TEST/api/mcp/connector", issuer), connectorResource(issuer));
  for (const resource of [undefined, "https://other.forms.test/api/mcp/connector", "https://app.forms.test/api/mcp", `${connectorResource(issuer)}?x=1`]) {
    assert.throws(() => requireResource(resource, issuer));
  }
  assert.deepEqual(parseConnectorScopes(), ["endpoints:read", "endpoints:write"]);
  assert.deepEqual(parseConnectorScopes("submissions:read submissions:read"), ["submissions:read"]);
  for (const scope of ["", "keys:write", "outcomes:write", "submissions:write"]) assert.throws(() => parseConnectorScopes(scope));
  assert.throws(() => oauthOrigin("https://user:password@app.forms.test"));
  assert.throws(() => oauthOrigin("https://app.forms.test/path"));
});

test("opaque credentials are random and only their hashes need storage", () => {
  const first = newOAuthSecret("efo");
  const second = newOAuthSecret("efo");
  assert.notEqual(first, second);
  assert.match(first, /^efo\.[A-Za-z0-9_-]{43}$/);
  assert.equal(secretMatches(first, secretHash(first)), true);
  assert.equal(secretMatches(second, secretHash(first)), false);
  assert.equal(secretMatches(first, "short"), false);
});
