/**
 * The docs hub and the support page (src/lib/docs.ts, src/lib/support.ts).
 *
 * Three ways these pages go wrong quietly: a guide is listed but has no page,
 * so the hub links to a 404; a page exists but is missing from the registry,
 * so the sitemap and the docs sidebar never mention it; or the support form's
 * endpoint is mistyped in the environment, so the page renders a form that
 * cannot submit. Each is a plain assertion here.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";

import { DOC_GROUPS, DOCS, docPath, nextDoc } from "../src/lib/docs.ts";
import { marketingUrls } from "../src/lib/marketing-urls.ts";

// Set before the module loads, because the page reads the configured value at
// module evaluation. Importing it with the variable unset would skip the very
// code path a deployment runs.
process.env.NEXT_PUBLIC_SUPPORT_FORM_ACTION = "https://endpoint.endpointforms.app/e/Support01";
const { SUPPORT_FORM_ACTION, supportFormAction } = await import("../src/lib/support.ts");

let pass = 0;
let fail = 0;

function t(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass += 1;
  else fail += 1;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) console.log(`        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`);
}

const DOCS_DIR = "src/app/(site)/docs";

console.log("\nThe docs registry:");
const slugs = DOCS.map((doc) => doc.slug);
t("no duplicate slugs", new Set(slugs).size, slugs.length);
t(
  "every guide is in a declared group",
  DOCS.filter((doc) => !DOC_GROUPS.some((group) => group.id === doc.group)).map((doc) => doc.slug),
  [],
);
t(
  "every group has at least one guide",
  DOC_GROUPS.filter((group) => !DOCS.some((doc) => doc.group === group.id)).map((group) => group.id),
  [],
);
t(
  "every guide has a page",
  slugs.filter((slug) => !existsSync(`${DOCS_DIR}/${slug}/page.tsx`)),
  [],
);
const pageDirs = readdirSync(DOCS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_"))
  .map((entry) => entry.name);
t(
  "every page is in the registry, so the hub and sitemap list it",
  pageDirs.filter((dir) => !slugs.includes(dir)),
  [],
);
t("the last guide's next guide wraps to the first", nextDoc(slugs.at(-1) ?? "").slug, slugs[0]);
t(
  "the install guides the app's checklist links to are in one section",
  ["webflow", "framer", "wordpress"].map((slug) => DOCS.find((doc) => doc.slug === slug)?.group),
  ["put-it-on-your-site", "put-it-on-your-site", "put-it-on-your-site"],
);

console.log("\nThe sitemap:");
const urls = marketingUrls();
t("lists /docs and /support", ["/docs", "/support"].filter((path) => !urls.includes(path)), []);
t("lists every guide", DOCS.map((doc) => docPath(doc.slug)).filter((path) => !urls.includes(path)), []);
t("lists nothing twice", urls.length - new Set(urls).size, 0);

console.log("\nWhere people find them:");
const footer = readFileSync("src/components/site-footer.tsx", "utf8");
t("the footer links /docs", footer.includes(`href: "/docs"`), true);
t("the footer links /support", footer.includes(`href: "/support"`), true);
const llms = readFileSync("public/llms.txt", "utf8");
t("llms.txt lists the docs hub", llms.includes("https://endpointforms.com/docs"), true);
t("llms.txt lists the support page", llms.includes("https://endpointforms.com/support"), true);

console.log("\nThe support form's endpoint (NEXT_PUBLIC_SUPPORT_FORM_ACTION):");
const endpoint = "https://endpoint.endpointforms.app/e/AbC123_-xyz";
t(
  "the configured value is read when the module loads",
  SUPPORT_FORM_ACTION,
  "https://endpoint.endpointforms.app/e/Support01",
);
t("unset shows no form", supportFormAction(undefined), null);
t("blank shows no form", supportFormAction("   "), null);
t("an endpoint address is used", supportFormAction(endpoint), endpoint);
t("surrounding whitespace is ignored", supportFormAction(`  ${endpoint}\n`), endpoint);
t(
  "a query string or fragment is dropped",
  supportFormAction(`${endpoint}?utm_source=x#top`),
  endpoint,
);
t(
  "a hosted form page is not an endpoint",
  supportFormAction("https://endpoint.endpointforms.app/f/AbC123"),
  null,
);
t("a bare workspace address is not an endpoint", supportFormAction("https://endpoint.endpointforms.app/"), null);
t("a path under the endpoint is refused", supportFormAction(`${endpoint}/token`), null);
t("plain http is refused", supportFormAction("http://endpoint.endpointforms.app/e/AbC123"), null);
t(
  "plain http on localhost is allowed for local development",
  supportFormAction("http://localhost:3000/e/AbC123"),
  "http://localhost:3000/e/AbC123",
);
t(
  "credentials in the address are refused",
  supportFormAction("https://user:pass@endpoint.endpointforms.app/e/AbC123"),
  null,
);
t("not a URL at all", supportFormAction("endpoint.endpointforms.app/e/AbC123"), null);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
