import Link from "next/link";

import { Container } from "@/components/container";
import { PageHeader } from "@/components/page-header";
import { Prose } from "@/components/prose";
import { TextLink } from "@/components/text-link";
import {
  DOC_GROUPS,
  DOCS,
  DOCS_HUB_PATH,
  docGroup,
  docPath,
  getDoc,
  nextDoc,
} from "@/lib/docs";
import { SITE_URL } from "@/lib/site";

const navLinkClass =
  "rounded-sm text-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * One docs guide, in the marketing site's existing article layout: the same
 * page header, measure and sticky side column as the spam teardowns, with the
 * docs index in the side column so the next guide is always one click away.
 */
export function DocArticle({ slug, children }: { slug: string; children: React.ReactNode }) {
  const doc = getDoc(slug);
  const group = docGroup(doc.group);
  const next = nextDoc(slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: doc.title,
    description: doc.summary,
    url: `${SITE_URL}${docPath(doc.slug)}`,
    isPartOf: {
      "@type": "CollectionPage",
      name: "Endpoint Forms docs",
      url: `${SITE_URL}${DOCS_HUB_PATH}`,
    },
    publisher: { "@type": "Organization", name: "Endpoint Forms" },
  };

  return (
    <main className="flex flex-1 flex-col pb-[clamp(4rem,9vw,7rem)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PageHeader eyebrow={`Docs · ${group.title}`} title={doc.title} lead={doc.summary} />

      <Container className="mt-[clamp(3rem,6vw,4.5rem)]">
        <div className="grid grid-cols-1 gap-y-12 lg:grid-cols-[minmax(0,68ch)_minmax(0,1fr)] lg:gap-x-16">
          <div className="min-w-0">
            <Prose>{children}</Prose>

            <div className="mt-14 flex max-w-[68ch] flex-col gap-2 border-t border-border pt-6">
              <p className="font-mono text-label uppercase text-muted-foreground">Next guide</p>
              <Link
                href={docPath(next.slug)}
                className="self-start rounded-sm text-h4 underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {next.title}
              </Link>
              <p className="mt-4 text-sm text-muted-foreground">
                Stuck? The <TextLink href="/support">support page</TextLink> answers the common
                questions and says how to reach us.
              </p>
            </div>
          </div>

          <nav
            aria-labelledby="docs-index"
            className="lg:sticky lg:top-24 lg:self-start lg:border-t lg:border-border lg:pt-5"
          >
            <h2 id="docs-index" className="font-mono text-label uppercase text-muted-foreground">
              <Link
                href={DOCS_HUB_PATH}
                className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                All docs
              </Link>
            </h2>
            <div className="mt-5 hidden flex-col gap-6 lg:flex">
              {DOC_GROUPS.map((entry) => (
                <div key={entry.id}>
                  <p className="text-sm font-medium text-foreground">{entry.title}</p>
                  <ul className="mt-2 flex flex-col gap-2">
                    {DOCS.filter((item) => item.group === entry.id).map((item) => {
                      const current = item.slug === doc.slug;
                      return (
                        <li key={item.slug}>
                          <Link
                            href={docPath(item.slug)}
                            aria-current={current ? "page" : undefined}
                            className={`${navLinkClass} ${current ? "text-foreground underline decoration-border-control underline-offset-4" : "text-muted-foreground"}`}
                          >
                            {item.title}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </nav>
        </div>
      </Container>
    </main>
  );
}
