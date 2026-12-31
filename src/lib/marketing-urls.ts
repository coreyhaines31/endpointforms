import { DOCS, docPath } from "./docs.ts";
import { GLOSSARY } from "./glossary.ts";
import { MARKETING_ROUTES } from "./site.ts";
import { SPAM_METHODS } from "./spam-methods.ts";

/**
 * Every indexable marketing path, in sitemap order (docs/05 §5, rule 5).
 * /thanks is deliberately absent: it is noindex.
 *
 * The dynamic children are derived from the same data modules that generate
 * the pages, rather than hand-listed. An earlier version listed only the
 * static routes, which silently left 37 of 63 pages — every glossary term and
 * every spam teardown — out of the sitemap entirely.
 *
 * Its own module so `tests/docs-routes.test.mts` can read the list without a
 * Next runtime.
 */
export function marketingUrls(): string[] {
  return [
    ...MARKETING_ROUTES,
    ...GLOSSARY.map((term) => `/glossary/${term.slug}`),
    ...SPAM_METHODS.map((method) => `/spam/${method.slug}`),
    ...DOCS.map((doc) => docPath(doc.slug)),
  ];
}
