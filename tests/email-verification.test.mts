import assert from "node:assert/strict";
import { classifyTruelist, verifyEmail } from "../src/lib/email-verification/client.ts";

const address = "lead@example.com";
const response = (email_state: string, email_sub_state = "email_ok", extra = {}) => ({ emails: [{ address, email_state, email_sub_state, ...extra }] });
assert.equal(classifyTruelist(response("ok"), address).status, "valid");
assert.equal(classifyTruelist(response("email_invalid"), address).status, "invalid");
assert.equal(classifyTruelist(response("ok", "is_disposable"), address).status, "disposable");
assert.equal(classifyTruelist(response("ok", "email_ok", { is_disposable: true }), address).status, "disposable");
for (const body of [response("risky"), response("accept_all"), response("ok", "is_role"), response("ok", "email_ok", { is_accept_all: true })]) {
  assert.equal(classifyTruelist(body, address).status, "risky");
}
for (const body of [response("unknown"), response("new_state"), response("ok", "unknown_error"), { emails: [] }, { emails: [response("ok"), response("ok")] }, response("email_invalid", "bad", { address: "someone@example.com" })]) {
  assert.equal(classifyTruelist(body, address).status, "unknown");
}
let requests = 0;
const fetchImpl: typeof fetch = async (url, init) => {
  requests++;
  assert.equal(String(url), "https://api.truelist.io/api/v1/verify_inline");
  assert.equal(init?.method, "POST");
  assert.equal(init?.redirect, "error");
  assert.equal(init?.cache, "no-store");
  assert.equal(JSON.parse(String(init?.body)).email, address);
  return Response.json(response("ok"));
};
assert.equal((await verifyEmail(address, "test-key", { fetchImpl })).status, "valid");
assert.equal(requests, 1);
for (const value of [null, [address], "no-email", "a\r\n@example.com"]) {
  assert.equal((await verifyEmail(value, "test-key", { fetchImpl })).reason, "missing_email");
}
assert.equal(requests, 1);
for (const code of [401, 402, 408, 429, 500]) {
  assert.equal((await verifyEmail(address, "test-key", { fetchImpl: async () => new Response("private provider detail", { status: code }) })).status, "unknown");
}
assert.equal((await verifyEmail(address, "test-key", { fetchImpl: async () => { throw Error("secret provider detail"); } })).status, "unknown");
for (const body of ["not json", "x".repeat(16_385)]) {
  assert.equal((await verifyEmail(address, "test-key", { fetchImpl: async () => new Response(body) })).status, "unknown");
}
const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(16_385)); controller.close(); } });
assert.equal((await verifyEmail(address, "test-key", { fetchImpl: async () => new Response(stream) })).reason, "invalid_response");
console.log("PASS email verification: classification, identity, private POST body, bounded reads and fail-open errors");
