/** One place for the handful of URLs that appear on more than one page. */

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://endpointforms.com";

/**
 * The signed-in app's own host (docs/05 §4.4). Separate from the site so the
 * app never shares an origin with the marketing pages' third-party scripts.
 */
export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://app.endpointforms.com";

/**
 * A submission's page in the app, as an absolute URL for emails (#151).
 *
 * Read from the environment at call time rather than from `APP_URL`, the way
 * `src/lib/api/context.ts` reads it, so a self-hoster's configured host is
 * the one in the link and a test can set it.
 */
export function submissionAppUrl(workspaceSlug: string, submissionPublicId: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "https://app.endpointforms.com").replace(/\/+$/, "");
  return `${base}/app/${encodeURIComponent(workspaceSlug)}/submissions/${encodeURIComponent(submissionPublicId)}`;
}

export const GITHUB_REPO = "coreyhaines31/endpointforms";
export const GITHUB_URL = `https://github.com/${GITHUB_REPO}`;
export const GITHUB_ISSUES_URL = `${GITHUB_URL}/issues`;
export const GITHUB_LICENSE_URL = `${GITHUB_URL}/blob/main/LICENSE`;

/**
 * The argument essay lives at a root slug, not under /blog.
 * Keyword research (docs/04 §8) confirmed Risk 9: the primary message has no
 * search demand, so the slug is argument-bearing rather than keyword-bearing
 * (docs/05 §11, marker 1).
 */
export const ARGUMENT_PATH = "/the-dishonest-dashboard";

/**
 * Primary nav. Five destinations, deliberately — the header is not a sitemap.
 * The live demo (#169) joined the original four because it is the one page
 * that answers "what is it like to use" without a signup.
 */
export const PRIMARY_NAV = [
  { href: "/demo", label: "Live demo" },
  { href: "/features", label: "Features" },
  { href: "/tools", label: "Free tools" },
  { href: "/spam", label: "Form spam" },
  { href: ARGUMENT_PATH, label: "The argument" },
] as const;

/**
 * Every static indexable route, in sitemap order. The /glossary/[term],
 * /spam/[method] and /docs/[guide] children are generated from their own data
 * modules rather than listed here, so this stays a hand-maintained list of
 * hand-made pages.
 */
export const MARKETING_ROUTES = [
  "/",
  ARGUMENT_PATH,
  "/demo",
  "/demo/submissions",
  "/demo/builder",
  "/demo/destinations",
  "/demo/analytics",
  "/features",
  "/features/submission-provenance",
  "/features/agent-forms",
  "/features/lead-outcomes",
  "/features/form-analytics",
  "/features/form-split-testing",
  "/solutions",
  "/solutions/agencies",
  "/solutions/in-house-ppc",
  "/tools",
  "/tools/form-spam-cost-calculator",
  "/tools/cost-per-closed-deal-calculator",
  "/tools/cost-per-usable-response-calculator",
  "/tools/form-drop-off-calculator",
  "/tools/form-field-payback-calculator",
  "/tools/lead-reconciliation-calculator",
  "/tools/outcome-weighted-split-test-calculator",
  "/tools/time-to-outcome-calculator",
  "/spam",
  "/glossary",
  "/docs",
  "/support",
  "/open-source",
  "/about",
  "/privacy",
  "/terms",
] as const;

/**
 * Appends the brand to a page title only when the result still fits the ~60
 * characters Google renders. Blindly suffixing "— Endpoint Forms" pushed 15
 * titles past the cut, which spends the truncation on our own name instead of
 * the words someone searched for.
 */
export function pageTitle(subject: string, brand = "Endpoint Forms"): string {
  const withBrand = `${subject} — ${brand}`;
  return withBrand.length <= 60 ? withBrand : subject;
}
