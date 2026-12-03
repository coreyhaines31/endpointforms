/**
 * Where sign-in sends someone afterwards (src/actions/form-state.ts, #154).
 *
 * Almost every case here is a refusal, and each one is asserted as the
 * fallback coming back, which is a positive claim about the return value
 * rather than an absence. The accepted paths at the end are what keeps the
 * guard honest in the other direction: a function that refused everything
 * would pass every refusal.
 *
 * The cases that motivated the issue are the control characters. The URL
 * parser strips tabs and newlines before it reads the value, so `/\t/evil.example`
 * starts with a single slash as a string and resolves to `https://evil.example/`
 * as a URL.
 */

import { safeNextPath } from "../src/actions/form-state.ts";

let pass = 0;
let fail = 0;

function check(name: string, value: unknown, want: string, fallback?: string) {
  const got = fallback === undefined ? safeNextPath(value) : safeNextPath(value, fallback);
  if (got === want) {
    pass += 1;
    console.log(`  PASS  ${name}`);
  } else {
    fail += 1;
    console.log(`  FAIL  ${name}\n        want ${JSON.stringify(want)}\n        got  ${JSON.stringify(got)}`);
  }
}

console.log("\ncontrol characters (#154)");
check("raw tab after the first slash", "/\t/evil.example", "/app");
check("raw LF after the first slash", "/\n/evil.example", "/app");
check("raw CR after the first slash", "/\r/evil.example", "/app");
check("percent-encoded tab", "/%09/evil.example", "/app");
check("percent-encoded LF", "/%0a/evil.example", "/app");
check("percent-encoded LF, upper case", "/%0A/evil.example", "/app");
check("percent-encoded CR", "/%0d/evil.example", "/app");
check("percent-encoded CR, upper case", "/%0D/evil.example", "/app");
check("raw tab with no second slash", "/\tevil.example", "/app");
check("NUL", "/app\u0000", "/app");
check("DEL", "/app\u007F", "/app");

console.log("\nprotocol-relative and backslashes");
check("protocol-relative", "//evil.example", "/app");
check("four slashes", "////evil.example", "/app");
check("slash backslash", "/\\evil.example", "/app");
check("backslash later in the path", "/app\\..\\evil", "/app");
check("percent-encoded backslash", "/%5cevil.example", "/app");
check("percent-encoded backslash, upper case", "/%5Cevil.example", "/app");
check("percent-encoded double slash", "/%2f%2fevil.example", "/app");
check("percent-encoded double slash, upper case", "/%2F%2Fevil.example", "/app");
check("dot segment that leaves a protocol-relative path", "/.//evil.example", "/app");
check("parent segment that leaves a protocol-relative path", "/..//evil.example", "/app");

console.log("\nschemes and absolute URLs");
check("javascript:", "javascript:alert(1)", "/app");
check("data:", "data:text/html,hi", "/app");
check("https absolute", "https://evil.example/", "/app");
check("http absolute", "http://evil.example/phish", "/app");
check("bare host", "evil.example", "/app");

console.log("\nmalformed and missing");
check("invalid percent-encoding falls back rather than throwing", "/app/%E0%A4%A", "/app");
check("lone percent", "/app/%", "/app");
check("empty string", "", "/app");
check("undefined", undefined, "/app");
check("null", null, "/app");
check("number", 42, "/app");
check("array", ["/app/acme"], "/app");
check("custom fallback is honoured", "//evil.example", "/login", "/login");

console.log("\naccepted");
check("/app", "/app", "/app");
check("workspace path", "/app/acme", "/app/acme");
check("nested path", "/app/acme/submissions", "/app/acme/submissions");
check("query string is kept", "/app/acme/submissions?x=1", "/app/acme/submissions?x=1");
check("hash is kept", "/app#section", "/app#section");
check("query and hash together", "/app/acme?tab=forms#top", "/app/acme?tab=forms#top");
check("encoded path segment is kept", "/app/invitations/abc%20def", "/app/invitations/abc%20def");
check("custom fallback does not replace a good path", "/app/acme", "/app/acme", "/login");

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
