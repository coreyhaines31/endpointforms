import type { Metadata } from "next";

import { Container } from "@/components/container";
import { PageHeader } from "@/components/page-header";
import { Prose } from "@/components/prose";
import { SupportForm } from "@/components/support-form";
import { TextLink } from "@/components/text-link";
import { DOCS_HUB_PATH, docPath } from "@/lib/docs";
import { GITHUB_ISSUES_URL, SITE_URL, pageTitle } from "@/lib/site";
import { SUPPORT_FORM_ACTION } from "@/lib/support";

const description =
  "Get help with Endpoint Forms: answers to the common questions about missing submissions, notification emails, spam, thank-you redirects and JavaScript forms, and how to contact us.";

export const metadata: Metadata = {
  title: pageTitle("Support"),
  description,
  alternates: { canonical: "/support" },
  openGraph: {
    title: "Support — Endpoint Forms",
    description,
    type: "website",
    url: "/support",
    siteName: "Endpoint Forms",
    images: ["/opengraph-image"],
  },
};

const NEW_ISSUE_URL = `${GITHUB_ISSUES_URL}/new`;

export default function SupportPage() {
  return (
    <main className="flex flex-1 flex-col pb-[clamp(4rem,9vw,7rem)]">
      <PageHeader
        eyebrow="Support"
        title="How can we help?"
        lead={
          <>
            Most questions are answered below or in the{" "}
            <TextLink href={DOCS_HUB_PATH}>docs</TextLink>. If yours is not, get in
            touch and a person will reply.
          </>
        }
      />

      <Container className="mt-[clamp(3rem,6vw,4.5rem)]">
        <section id="contact" className="scroll-mt-20">
          <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
            <h2 className="text-h3 sm:text-h2">Contact us</h2>
            <p className="max-w-[46ch] text-sm text-muted-foreground">
              Include your workspace URL and the page your form is on. It saves a round
              of questions.
            </p>
          </div>

          <div className="mt-8">
            {SUPPORT_FORM_ACTION ? (
              <SupportForm action={SUPPORT_FORM_ACTION} siteUrl={SITE_URL} />
            ) : (
              <div className="max-w-xl rounded-lg border border-border bg-card p-6 sm:p-8">
                <p className="font-mono text-label uppercase text-muted-foreground">
                  File a request on GitHub
                </p>
                <p className="mt-3 text-base text-foreground">
                  Support requests are handled through GitHub issues for now. Open one
                  with what you expected, what happened instead, and your workspace URL,
                  and we will reply there.
                </p>
                <p className="mt-3 text-sm text-muted-foreground">
                  Issues are public, so leave out passwords, API keys and anything your
                  form’s visitors submitted.
                </p>
                <a
                  href={NEW_ISSUE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="signal-fill mt-6 inline-flex h-11 items-center justify-center gap-1.5 rounded-md px-4 text-base font-medium transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Open a GitHub issue
                  <span aria-hidden="true">↗</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </div>
            )}
          </div>
        </section>
      </Container>

      <Container className="mt-[clamp(3rem,6vw,4.5rem)]">
        <section id="common-questions" className="scroll-mt-20">
          <div className="border-t border-border pt-6">
            <h2 className="text-h3 sm:text-h2">Common questions</h2>
          </div>

          <Prose className="mt-8">
            <h3>Submissions are not arriving</h3>
            <ul>
              <li>
                Check the form’s <code>action</code> is your endpoint’s address exactly, as
                shown on its page in the app, and that <code>method</code> is{" "}
                <code>POST</code>.
              </li>
              <li>
                Check every field has a <code>name</code>. Fields without one are not sent,
                and a form with no named fields sends nothing.
              </li>
              <li>
                Submit the form yourself and watch where the browser goes. Our thank-you
                page, or yours, means it worked. An error page says what was wrong, for
                example an archived endpoint or a file that is too large.
              </li>
              <li>
                Look in <strong>Submissions</strong> with no filters set. A submission
                marked as spam is still there, marked, never deleted.
              </li>
              <li>
                Still nothing? Paste the curl test from the endpoint’s page into a
                terminal. If that arrives and your form does not, the problem is in the
                page; see{" "}
                <TextLink href={docPath("existing-form")}>pointing an existing form</TextLink>.
              </li>
            </ul>

            <h3>The notification email never came</h3>
            <ul>
              <li>
                Check spam and promotions for{" "}
                <code>notifications@mail.endpointforms.com</code>.
              </li>
              <li>
                Open the endpoint’s destinations. The email destination’s delivery log
                shows every send, whether it worked, and why not if it failed.
              </li>
              <li>
                If the endpoint’s page says nobody will be told, every destination is
                paused or removed. Add an email destination again.
              </li>
              <li>
                Each address must belong to a member of your workspace. More in{" "}
                <TextLink href={docPath("email-notifications")}>email notifications</TextLink>.
              </li>
            </ul>

            <h3>I am getting spam</h3>
            <p>
              Add the hidden <code>_ef_hp</code> honeypot field to your form, and add
              domains, IP addresses or keywords to <strong>Settings → Spam lists</strong>.
              Flagged submissions are kept and marked rather than deleted, so you can check
              nothing real was caught. See{" "}
              <TextLink href={docPath("spam-protection")}>spam protection</TextLink>.
            </p>

            <h3>The form does not go to my thank-you page</h3>
            <p>
              Add a hidden <code>_redirect</code> field with the full address of your
              page, starting with <code>https://</code>, on the same website as the form,
              including the same <code>www</code> or not. A redirect that breaks those
              rules is ignored and visitors see our default page. Forms we host always
              show their own thank-you message. See{" "}
              <TextLink href={docPath("thank-you-page")}>thank-you pages</TextLink>.
            </p>

            <h3>My JavaScript form gets a CORS error, or no redirect</h3>
            <p>
              The endpoint accepts requests from any website, so there is nothing to
              allow-list on our side. A form sent with <code>fetch</code> gets a JSON
              answer, never a redirect, so your script decides what to show next. If the
              browser reports a CORS error, the request usually did not reach the
              endpoint: check the address, and use <code>POST</code>. A request with a{" "}
              <code>Content-Type</code> of <code>application/json</code> is fine too. The
              REST API at <code>/api/v1</code> is different: it is for servers and does
              not accept browser requests. See{" "}
              <TextLink href={docPath("existing-form")}>sending with JavaScript</TextLink>.
            </p>
          </Prose>
        </section>
      </Container>

      <Container className="mt-[clamp(3rem,6vw,4.5rem)]">
        <aside className="max-w-[68ch] border border-border bg-card p-6 sm:p-8">
          <p className="font-mono text-label uppercase text-muted-foreground">More help</p>
          <ul className="mt-4 flex flex-col gap-2.5 text-base">
            <li>
              <TextLink href={DOCS_HUB_PATH}>Docs</TextLink>: setup guides for every
              feature
            </li>
            <li>
              <TextLink href="/demo">Live demo</TextLink>: look around the app with sample
              data, no signup
            </li>
            <li>
              <TextLink href={GITHUB_ISSUES_URL} external>
                GitHub issues
              </TextLink>
              : report a bug or ask for a feature
            </li>
          </ul>
        </aside>
      </Container>
    </main>
  );
}
