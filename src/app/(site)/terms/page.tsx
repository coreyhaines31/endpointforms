import type { Metadata } from "next";
import { Container } from "@/components/container";
import { PageHeader } from "@/components/page-header";
import { Prose } from "@/components/prose";
import { TextLink } from "@/components/text-link";
import { GITHUB_LICENSE_URL } from "@/lib/site";

const title = "Terms";
const description =
  "The terms for Endpoint Forms: the website, and the hosted form builder at app.endpointforms.com. Free while we’re early, what you may not use it for, who owns your data, and the limits of what we owe you.";

export const metadata: Metadata = {
  title: `${title} — Endpoint Forms`,
  description,
  alternates: { canonical: "/terms" },
  openGraph: {
    title: `${title} — Endpoint Forms`,
    description,
    type: "website",
    url: "/terms",
    siteName: "Endpoint Forms",
    images: ["/opengraph-image"],
  },
};

export default function TermsPage() {
  return (
    <main className="flex flex-1 flex-col pb-[clamp(4rem,9vw,7rem)]">
      <PageHeader
        eyebrow="Legal · Last updated 2026-12-04"
        title="Terms"
        lead={
          <>
            These cover the website and the hosted version of Endpoint Forms. They are written
            to be read, and where something usual has been left out it is because it does not
            apply, not because it was forgotten.
          </>
        }
      />

      <Container className="mt-[clamp(3rem,6vw,4.5rem)]">
        <Prose>
          <h2>Who we are</h2>
          <p>
            Endpoint Forms is operated by Swipe Files LLC, a California company (“we”, “us”).
            Using the website or creating an account means these terms apply to you. If you
            use Endpoint Forms for a company, you are agreeing for that company.
          </p>

          <h2>The hosted service</h2>
          <p>
            The hosted version at app.endpointforms.com is <strong>free while we are
            early</strong>. There are no paid plans yet. When there are, we will publish the
            prices first and email account owners at least 30 days before anything you use
            starts to cost money. Exports are never paywalled, on any plan, and we will not
            delete your data because a plan changed.
          </p>
          <p>
            You need an account to use it. Keep your password and API keys to yourself; you
            are responsible for what happens under your account. You must be at least 16.
          </p>
          <p>
            Some destinations are not built yet and are labelled that way in the app,
            including HubSpot and Salesforce. We do not promise any feature, integration or
            date that is not running in the product today.
          </p>

          <h2>Your data</h2>
          <p>
            Your forms and the submissions they collect belong to you. We process submissions
            only to store them, show them to your workspace, and deliver them to the
            destinations you configure. You can export them at any time, and delete them at
            any time through the API. How that works, and who else is involved, is on the{" "}
            <TextLink href="/privacy">privacy page</TextLink>.
          </p>
          <p>
            You are responsible for having the right to collect what your forms collect, and
            for telling the people who fill them in what you will do with it.
          </p>

          <h2>What you may not use it for</h2>
          <p>
            No spam, phishing or credential collection, no forms impersonating someone else,
            nothing illegal, and no collecting payment card numbers, government ID numbers or
            health records through a form. Do not use email destinations to send messages to
            people who did not ask for them, and do not try to get around rate limits, reach
            another workspace’s data, or load-test the hosted service. We may suspend a form
            or an account that does any of this, and where we can we will tell you why.
          </p>

          <h2>What we say on this site</h2>
          <p>
            The statistics quoted here are third-party published figures and the quotes are
            verbatim from public forum threads, attributed to the handle that wrote them. The
            product numbers in the illustrations are invented to show what the product
            reports, not a result any customer got, and they are labelled that way where they
            appear. Nothing here is legal, financial or marketing advice.
          </p>

          <h2>The software is licensed separately</h2>
          <p>
            The Endpoint Forms source code is licensed under AGPL-3.0. Your rights to use,
            modify and redistribute the code come from{" "}
            <TextLink href={GITHUB_LICENSE_URL} external>
              that license
            </TextLink>{" "}
            and nothing on this page adds to or subtracts from them. These terms cover the
            website and the hosted service; the license covers the software. The Endpoint
            Forms name and logo are ours.
          </p>

          <h2>Ending it</h2>
          <p>
            You can stop using Endpoint Forms whenever you like, and ask us to delete your
            workspace and account. We
            may end the hosted service with at least 30 days’ notice by email, and you will be
            able to export everything before it goes.
          </p>

          <h2>No warranty, and the limit of what we owe you</h2>
          <p>
            The website and the hosted service are provided as-is. We work to keep them up and
            your submissions safe, but we do not promise either will be uninterrupted or
            error-free. To the extent the law allows, we are not liable for indirect or
            consequential losses, and our total liability for anything connected to Endpoint
            Forms is capped at the amount you paid us in the twelve months before the claim
            &mdash; which, while it is free, is zero. None of this limits liability that cannot
            legally be limited.
          </p>

          <h2>Changes, and which law applies</h2>
          <p>
            When these terms change we will update the date at the top, and for a change that
            matters we will email account owners first. They are governed by the laws of the
            State of California, and any dispute belongs in the state or federal courts in San
            Diego County, California.
          </p>
        </Prose>
      </Container>
    </main>
  );
}
