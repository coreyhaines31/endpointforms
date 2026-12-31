import type { Metadata } from "next";

import { Container } from "@/components/container";
import { PageHeader } from "@/components/page-header";
import { TextLink } from "@/components/text-link";
import { DOC_GROUPS, DOCS, DOCS_HUB_PATH, docPath } from "@/lib/docs";
import { APP_URL, SITE_URL, pageTitle } from "@/lib/site";

const title = "Docs";
const description =
  "How to put a form on your site with Endpoint Forms, get told about every submission, keep spam out and send leads to Zapier, Google Sheets, Slack or your CRM.";

export const metadata: Metadata = {
  title: pageTitle("Docs: set up your forms"),
  description,
  alternates: { canonical: DOCS_HUB_PATH },
  openGraph: {
    title: `${title} — Endpoint Forms`,
    description,
    type: "website",
    url: DOCS_HUB_PATH,
    siteName: "Endpoint Forms",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/opengraph-image"],
    title: `${title} — Endpoint Forms`,
    description,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "Endpoint Forms docs",
  description,
  url: `${SITE_URL}${DOCS_HUB_PATH}`,
  hasPart: DOCS.map((doc) => ({
    "@type": "TechArticle",
    name: doc.title,
    url: `${SITE_URL}${docPath(doc.slug)}`,
    abstract: doc.summary,
  })),
};

export default function DocsHubPage() {
  return (
    <main className="flex flex-1 flex-col pb-[clamp(4rem,9vw,7rem)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PageHeader
        eyebrow="Docs"
        title="Set up your forms, step by step"
        lead={
          <>
            How to put a form on your site, get told about every submission, keep spam
            out, and send your leads wherever they need to go. Written for marketers;
            the developer details are at the end.
          </>
        }
      />

      <Container className="mt-[clamp(3rem,6vw,4.5rem)]">
        <aside className="max-w-[68ch] border border-border bg-card p-6 sm:p-8">
          <p className="font-mono text-label uppercase text-muted-foreground">New here?</p>
          <p className="mt-3 text-base text-foreground">
            The <TextLink href={docPath("quick-start")}>quick start</TextLink> takes you
            from a new account to your first submission in about five minutes. Already
            signed up? The overview page of your workspace has a checklist that shows
            what is left.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            <TextLink href={`${APP_URL.replace(/\/+$/, "")}/signup`} prefetch={false}>
              Create an account
            </TextLink>{" "}
            · <TextLink href="/support">Get help</TextLink>
          </p>
        </aside>
      </Container>

      {DOC_GROUPS.map((group) => (
        <Container key={group.id} className="mt-[clamp(3rem,6vw,4.5rem)]">
          <section id={group.id} className="scroll-mt-20">
            <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
              <h2 className="text-h3 sm:text-h2">{group.title}</h2>
              <p className="max-w-[46ch] text-sm text-muted-foreground">{group.summary}</p>
            </div>

            <ul className="mt-8 grid grid-cols-1 border-t border-border md:grid-cols-2 md:gap-x-12">
              {DOCS.filter((doc) => doc.group === group.id).map((doc) => (
                <li key={doc.slug} className="border-b border-border py-5">
                  <h3 className="text-base">
                    <TextLink href={docPath(doc.slug)}>{doc.title}</TextLink>
                  </h3>
                  <p className="mt-2 max-w-[52ch] text-sm text-muted-foreground">{doc.summary}</p>
                </li>
              ))}
            </ul>
          </section>
        </Container>
      ))}
    </main>
  );
}
