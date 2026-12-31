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
 *
 * The second half is the endpoint's thank-you page setting, the other place a
 * value someone typed decides where a browser goes next.
 */

import { safeNextPath } from "../src/actions/form-state.ts";
import {
  checkThankYouUrl,
  defaultThanksUrl,
  resolveThanksTarget,
} from "../src/lib/ingest/respond.ts";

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

// ---------------------------------------------------------------------------
// The endpoint's thank-you page setting (src/lib/ingest/respond.ts)
// ---------------------------------------------------------------------------

function same(name: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) === JSON.stringify(want)) {
    pass += 1;
    console.log(`  PASS  ${name}`);
  } else {
    fail += 1;
    console.log(`  FAIL  ${name}\n        want ${JSON.stringify(want)}\n        got  ${JSON.stringify(got)}`);
  }
}

const refused = (value: string) => {
  const result = checkThankYouUrl(value);
  return result.ok ? `accepted as ${result.url}` : "refused";
};

console.log("\nthank-you setting: refused on save");
for (const [name, value] of [
  ["javascript:", "javascript:alert(document.cookie)"],
  ["javascript: in capitals", "JavaScript:alert(1)"],
  ["javascript: with a tab the URL parser strips", "java\tscript:alert(1)"],
  ["javascript: behind leading spaces", "   javascript:alert(1)"],
  ["data:", "data:text/html,<script>alert(1)</script>"],
  ["vbscript:", "vbscript:msgbox(1)"],
  ["file:", "file:///etc/passwd"],
  ["ftp:", "ftp://acme.example/thanks"],
  ["protocol-relative", "//evil.example/phish"],
  ["protocol-relative behind a space", " //evil.example/phish"],
  ["backslashes", "\\\\evil.example"],
  ["slash backslash", "/\\evil.example"],
  ["a relative path, which would mean our domain", "/thank-you"],
  ["a bare host with no scheme", "www.yoursite.com/thank-you"],
  ["a header-splitting attempt", "https://acme.example/thanks\r\nSet-Cookie: a=b"],
  ["a line feed alone", "https://acme.example/\nthanks"],
  ["an absurd length", `https://acme.example/${"a".repeat(2100)}`],
] as const) {
  same(name, refused(value), "refused");
}
const why = checkThankYouUrl("javascript:alert(1)");
same("with a sentence a person can act on", !why.ok && /https:\/\//.test(why.message), true);
const relative = checkThankYouUrl("/thank-you");
same("a relative path is told to use the full address", !relative.ok && /full address/.test(relative.message), true);

console.log("\nthank-you setting: accepted on save");
same("a full https address", checkThankYouUrl("https://www.yoursite.com/thank-you"), { ok: true, url: "https://www.yoursite.com/thank-you" });
same("trimmed, with its query kept", checkThankYouUrl("  https://acme.example/thanks?plan=pro  "), { ok: true, url: "https://acme.example/thanks?plan=pro" });
same("http, normalised the way the redirect sends it", checkThankYouUrl("http://acme.example"), { ok: true, url: "http://acme.example/" });
same("another host than ours, because the owner chose it", checkThankYouUrl("https://other-site.example/done"), { ok: true, url: "https://other-site.example/done" });
same("empty clears it", checkThankYouUrl("   "), { ok: true, url: null });

console.log("\nthank-you setting: where the browser goes");
const request = (headers: Record<string, string> = {}) =>
  new Request("https://forms.endpointforms.test/e/abc123", { method: "POST", headers });
const thanks = defaultThanksUrl(request());
const SAVED = "https://www.yoursite.com/thank-you";
same("no _redirect: the saved page", resolveThanksTarget(request(), { requested: null, configured: SAVED }), SAVED);
same(
  "an explicit _redirect still wins on a plain post",
  resolveThanksTarget(request({ origin: "https://acme.example" }), { requested: "https://acme.example/own", configured: SAVED }),
  "https://acme.example/own",
);
same(
  "and keeps its own host check, setting or not",
  resolveThanksTarget(request({ origin: "https://acme.example" }), { requested: "https://evil.example/phish", configured: SAVED }),
  thanks,
);
same(
  "the hosted form's own thank-you page gives way to the setting",
  resolveThanksTarget(request(), { requested: "/f/abc123/thanks", configured: SAVED, preferSetting: true }),
  SAVED,
);
same(
  "and is used as before when nothing is saved",
  resolveThanksTarget(request(), { requested: "/f/abc123/thanks", configured: null, preferSetting: true }),
  "https://forms.endpointforms.test/f/abc123/thanks",
);
// Written to the column without going through the app: checked again, and a
// bad value falls back to exactly what would happen without a setting.
same("a stored javascript: is never sent", resolveThanksTarget(request(), { requested: null, configured: "javascript:alert(1)" }), thanks);
same("nor a stored //evil.example", resolveThanksTarget(request(), { requested: null, configured: "//evil.example" }), thanks);
same(
  "nor a stored relative path, even on the hosted form",
  resolveThanksTarget(request(), { requested: "/f/abc123/thanks", configured: "/elsewhere", preferSetting: true }),
  "https://forms.endpointforms.test/f/abc123/thanks",
);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
