import type { Metadata } from "next";

import { pageTitle } from "./site.ts";

/**
 * The docs hub at /docs: every guide, in reading order, grouped.
 *
 * The hub page, each guide's sidebar and "next guide" link, and the marketing
 * sitemap all read this list, so a guide added here appears in all of them and
 * a guide removed here cannot linger in any. `tests/docs-routes.test.mts`
 * checks that each entry has a page and that the sitemap lists it.
 *
 * Every guide describes what the code does today. When behaviour changes, the
 * guide changes with it; a guide that documents a feature we do not have is a
 * support ticket we wrote ourselves.
 */

export const DOCS_HUB_PATH = "/docs";

export type DocGroupId =
  | "get-started"
  | "put-it-on-your-site"
  | "handle-submissions"
  | "send-leads-elsewhere"
  | "developers";

/** `id` doubles as the hub's section anchor, which the app's setup checklist links to. */
export const DOC_GROUPS: readonly { id: DocGroupId; title: string; summary: string }[] = [
  {
    id: "get-started",
    title: "Get started",
    summary: "From a new account to your first submission in a few minutes.",
  },
  {
    id: "put-it-on-your-site",
    title: "Put it on your site",
    summary: "Point a form you already have at Endpoint Forms, or embed one we host.",
  },
  {
    id: "handle-submissions",
    title: "Handle submissions",
    summary: "Thank-you pages, spam, campaign tracking, notifications and exports.",
  },
  {
    id: "send-leads-elsewhere",
    title: "Send leads elsewhere",
    summary: "Webhooks, Zapier, Google Sheets and Slack.",
  },
  {
    id: "developers",
    title: "For developers",
    summary: "The REST API, the MCP server and the command-line tool.",
  },
];

export type DocEntry = {
  slug: string;
  group: DocGroupId;
  /** The page's H1 and its name in every list. */
  title: string;
  /** One sentence: the hub's card text and the page's meta description. */
  summary: string;
};

export const DOCS: readonly DocEntry[] = [
  {
    slug: "quick-start",
    group: "get-started",
    title: "Quick start",
    summary:
      "Create an account, create an endpoint, paste one snippet into your page and watch the first submission arrive.",
  },
  {
    slug: "existing-form",
    group: "put-it-on-your-site",
    title: "Point an existing form at Endpoint Forms",
    summary:
      "Keep the form you already have. Change its action and method, check each field has a name, and submissions start arriving.",
  },
  {
    slug: "html",
    group: "put-it-on-your-site",
    title: "Install on a plain HTML site",
    summary: "Paste a form or an embed snippet into any HTML page you can edit.",
  },
  {
    slug: "webflow",
    group: "put-it-on-your-site",
    title: "Install on Webflow",
    summary:
      "Send a Webflow form to Endpoint Forms, or drop a hosted form into a Code Embed element.",
  },
  {
    slug: "framer",
    group: "put-it-on-your-site",
    title: "Install on Framer",
    summary: "Add a hosted form to a Framer page with the Embed component.",
  },
  {
    slug: "wordpress",
    group: "put-it-on-your-site",
    title: "Install on WordPress",
    summary: "Add a form or a hosted form to a WordPress page with the Custom HTML block.",
  },
  {
    slug: "embed-modes",
    group: "put-it-on-your-site",
    title: "Embed a hosted form",
    summary:
      "The four ways to show a form we host: a link, a plain iframe, inline, or a popup, and what each one does with your campaign tracking.",
  },
  {
    slug: "thank-you-page",
    group: "handle-submissions",
    title: "Send people to your own thank-you page",
    summary:
      "Set a thank-you page on the endpoint, or add a hidden _redirect field, and visitors land on your page after they submit instead of ours.",
  },
  {
    slug: "spam-protection",
    group: "handle-submissions",
    title: "Spam protection",
    summary:
      "What Endpoint Forms checks, how to add the hidden honeypot field to your own form, and why a flagged submission is never thrown away.",
  },
  {
    slug: "utm-tracking",
    group: "handle-submissions",
    title: "UTM and click ID tracking",
    summary:
      "How UTM tags and ad click IDs such as gclid reach each submission, and how to make sure they do.",
  },
  {
    slug: "email-notifications",
    group: "handle-submissions",
    title: "Email notifications",
    summary:
      "Every endpoint emails you about each submission from the moment it exists. Change who gets it, the subject, or switch it off.",
  },
  {
    slug: "export",
    group: "handle-submissions",
    title: "Export submissions to CSV or JSON",
    summary: "Download every submission, or just the ones a filter matches, from the inbox.",
  },
  {
    slug: "webhooks",
    group: "send-leads-elsewhere",
    title: "Webhooks",
    summary:
      "A signed JSON request to any https address for each submission: the payload, the headers, verifying the signature and how retries work.",
  },
  {
    slug: "zapier",
    group: "send-leads-elsewhere",
    title: "Send submissions to Zapier",
    summary:
      "Use a Webhooks by Zapier Catch Hook as a webhook destination and connect submissions to thousands of apps.",
  },
  {
    slug: "google-sheets",
    group: "send-leads-elsewhere",
    title: "Send submissions to Google Sheets",
    summary:
      "Connect a spreadsheet and every submission becomes a row, matched to your columns by name.",
  },
  {
    slug: "slack",
    group: "send-leads-elsewhere",
    title: "Send submissions to Slack",
    summary: "Post each submission to a Slack channel with an incoming webhook.",
  },
  {
    slug: "api",
    group: "developers",
    title: "API, MCP server and CLI",
    summary:
      "Where the developer documentation lives: the REST API and its OpenAPI file, the MCP servers for AI agents, and the command-line tool.",
  },
];

export function docPath(slug: string): string {
  return `${DOCS_HUB_PATH}/${slug}`;
}

export function getDoc(slug: string): DocEntry {
  const doc = DOCS.find((entry) => entry.slug === slug);
  if (!doc) throw new Error(`No doc with slug "${slug}" in src/lib/docs.ts`);
  return doc;
}

export function docGroup(id: DocGroupId) {
  const group = DOC_GROUPS.find((entry) => entry.id === id);
  if (!group) throw new Error(`No doc group "${id}" in src/lib/docs.ts`);
  return group;
}

/** The guide after this one, wrapping to the first. */
export function nextDoc(slug: string): DocEntry {
  const index = DOCS.findIndex((entry) => entry.slug === slug);
  return DOCS[(index + 1) % DOCS.length];
}

/** Each guide's metadata, shaped like the rest of the marketing site's. */
export function docMetadata(slug: string): Metadata {
  const doc = getDoc(slug);
  const url = docPath(doc.slug);
  const title = pageTitle(doc.title);
  return {
    title,
    description: doc.summary,
    alternates: { canonical: url },
    openGraph: {
      title,
      description: doc.summary,
      type: "article",
      url,
      siteName: "Endpoint Forms",
      images: ["/opengraph-image"],
    },
    twitter: {
      card: "summary_large_image",
      images: ["/opengraph-image"],
      title,
      description: doc.summary,
    },
  };
}
