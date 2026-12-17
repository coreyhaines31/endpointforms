import type { Metadata } from "next";
import { Container } from "@/components/container";
import { PageHeader } from "@/components/page-header";
import { Prose } from "@/components/prose";
import { TextLink } from "@/components/text-link";
import { GITHUB_URL } from "@/lib/site";

const title = "Privacy";
const description =
  "What Endpoint Forms collects: your account, the submissions your forms receive (which are yours), and page analytics on the marketing site only. No ad-platform audiences, and no analytics at all on a form we host for a customer.";

export const metadata: Metadata = {
  title: `${title} — Endpoint Forms`,
  description,
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: `${title} — Endpoint Forms`,
    description,
    type: "website",
    url: "/privacy",
    siteName: "Endpoint Forms",
    images: ["/opengraph-image"],
  },
};

export default function PrivacyPage() {
  return (
    <main className="flex flex-1 flex-col pb-[clamp(4rem,9vw,7rem)]">
      <PageHeader
        eyebrow="Legal · Last updated 2026-12-06"
        title="Privacy"
        lead={
          <>
            Endpoint Forms is a form builder, so this page has two kinds of people in it: you,
            if you have an account, and the people who fill in your forms. Here is what we keep
            about each, and why.
          </>
        }
      />

      <Container className="mt-[clamp(3rem,6vw,4.5rem)]">
        <Prose>
          <h2>Who is responsible</h2>
          <p>
            Endpoint Forms is operated by Swipe Files LLC in San Diego, California. For your
            account we are the controller. For the submissions your forms collect, you are,
            and we process them on your behalf.
          </p>

          <h2>If you have an account</h2>
          <p>
            Your email address, your name if you give one, and a password hash (argon2; we
            never store or log the password itself). Google sign-in is not switched on yet;
            when it is, signing in with Google will send us your email address and name. We
            keep the workspaces you create or join,
            and a hash of the IP address of sign-in attempts so we can rate-limit them.
          </p>
          <p>
            We use this to run your account and to send you the emails the product needs to
            send: sign-in codes, invitations and notifications you set up. Not a newsletter,
            and never anything you have not asked for.
          </p>

          <h2>If you connect an AI assistant</h2>
          <p>
            Connecting an assistant gives it the permissions you approve for one workspace
            you own. It can receive form definitions and statistics, and create or change
            forms when you request that. Reading or exporting submitted lead details needs
            separate permission and can share personal information with the assistant’s
            provider. That provider handles the conversation under its own privacy policy.
          </p>
          <p>
            We store the app’s client metadata, the workspace, who approved the connection,
            its permissions and expiry, and hashes of its access credentials. The consent
            window uses a temporary, host-only cookie and does not run marketing analytics.
            Connections last up to 30 days; inactivity can end them sooner. Workspace owners
            can disconnect an app in settings to stop its next request. Disconnecting cannot
            remove information already shared in a conversation. Expiry stops access; it
            does not automatically erase the stored connection record.
          </p>

          <h2>If you filled in a form that runs on Endpoint Forms</h2>
          <p>
            Your answers, and any files you attached, belong to the person or company whose
            form it was. We store them for that workspace and deliver them where its owners
            told us to (a webhook, an email, Slack or a Google Sheet). Alongside your answers we record when
            you submitted, your browser’s user agent, the page and referrer you arrived from,
            campaign parameters and ad click ids (such as <code>gclid</code>), a salted hash of
            your IP address (never the address itself), and the Origin stamp &mdash; Human,
            Agent or Unverified &mdash; with the reasons for it.
          </p>
          <p>
            On a form with more than one screen, the answers you have given so far are saved
            each time you move to the next screen, with the same details as above, even if you
            never press submit. The form’s owner can see these partial answers.
          </p>
          <p>
            To change or delete what you submitted, ask the owner of the form: they control it.
            If you cannot reach them, write to us and we will pass the request on.
          </p>

          <h2>What we do not do</h2>
          <p>
            We do not sell, rent or trade personal data. We do not run it through an enrichment
            service to find out where you work. We do not upload anyone’s email address to
            Google, Meta or LinkedIn as a customer list, a custom audience or a seed for a
            lookalike audience. We do not read the submissions in your workspace except when
            you ask us to help with something, or to stop abuse of the service.
          </p>

          <h2>Who else is involved</h2>
          <p>
            Only the companies the thing cannot run without: Vercel (hosting), Prisma
            (the Postgres database, which also holds uploaded files), and PostShiba (sending
            email). Google is involved only if you connect a Google Sheet, and Slack only if
            you add a Slack destination. Google sign-in is not switched on yet; when it is,
            Google will also be involved for people who sign in with it. If you connect an
            AI assistant, its provider receives the tool arguments and results for your
            requested actions, within the permissions you approved. Destinations you
            configure
            receive your submissions because you told us to send them there. If we add a
            company to this list, this page changes before it does.
          </p>

          <h2>Analytics, cookies, and tracking</h2>
          <p>
            This page said “no analytics” until September 2026, and promised that if that
            changed it would change first and name the tool. It changed, so here are the tools:
            this site counts page views with{" "}
            <a href="https://usefathom.com" rel="noreferrer">Fathom Analytics</a> and with{" "}
            <a href="https://headstream.app" rel="noreferrer">Headstream</a>, both loaded
            through <a href="https://tracerkit.com" rel="noreferrer">TracerKit</a>. Headstream
            and TracerKit are our own products. Still no Google Analytics, no Meta pixel, no
            session recording, no heatmaps.
          </p>
          <p>
            <strong>It does not run on a form we host for a customer.</strong> A hosted form is
            somebody else’s lead capture, on traffic they paid for; measuring their visitors
            would make us a third party on their page. The analytics tag is loaded by the
            marketing site alone (not the signed-in app either), and a test in the repo fails
            the build if it ever becomes reachable from the form.
          </p>
          <p>
            Fathom is cookieless, and that is checkable rather than a promise we are asking you
            to take: the script it serves never touches <code>document.cookie</code>. It records
            the page you looked at, where you arrived from, and coarse device and country
            information, aggregated. It does not build a profile of you, follow you to other
            sites, or know who you are. The one thing it stores in your browser is a
            <code>blockFathomTracking</code> flag, and only if you opt out.
          </p>
          <p>
            Headstream is not cookieless. It sets one first-party cookie,{" "}
            <code>hs_vid</code>, holding a random visitor id for up to 400 days, and keeps the
            same id plus a 30-minute session id in your browser’s storage, so a return visit
            counts as the same visitor. With it, it records the pages you view, where you
            arrived from, campaign parameters, outbound link clicks and coarse device and
            location information. If you submit a form on this site it would also record any
            email, name, company or phone field in it; no form on the marketing site asks for
            those today. Headstream runs on Cloudflare and stores events with Tinybird. It does
            not follow you to other sites, and it is not connected to your Endpoint Forms
            account.
          </p>
          <p>
            Apart from Headstream’s cookie, the marketing site sets no cookies. If you switch
            the theme, the word{" "}
            <code>light</code> or <code>dark</code> is saved in your browser’s local storage so
            the page doesn’t flash the wrong colours next time. That value never leaves your
            browser.
          </p>
          <p>
            The app sets a sign-in session cookie, because staying signed in needs one. A form
            we host sets one first-party cookie holding a random id for twelve weeks, so a
            returning visitor sees the same version of a form under a split test. It is not a
            fingerprint and it is never shared.
          </p>
          <p>
            Our hosting provider keeps ordinary server request logs — IP address, user agent,
            the URL requested — for operational and security reasons. That is standard for any
            website and it is not something we read, analyse, or connect to your email address.
          </p>

          <h2>How long we keep it</h2>
          <p>
            Account data lasts as long as the account. Submissions and partial answers last
            until we delete the workspace at your request. Files attached to a submission are
            deleted 90 days after upload; the file’s name, size and checksum stay so the
            submission can show what was there. Deleting a submission through the API
            removes it from the inbox, exports, the API and reports, but the row stays in the
            database marked as deleted. To have it erased for good, ask us and we will remove
            it. Erased data leaves the database provider’s backups as they roll over.
          </p>

          <h2>Your rights, and how to use them</h2>
          <p>
            You can export submissions from inside the app, and delete them through the API.
            For anything else &mdash; a copy of what we hold, a correction, erasing
            deleted submissions for good, deleting a workspace or the account itself &mdash;
            get in touch through{" "}
            <TextLink href="https://corey.co" external>
              corey.co
            </TextLink>{" "}
            and it goes to a person. If you are in the EU or UK, that is also how you exercise
            your rights under the GDPR: access, correction, deletion, portability and objection.
          </p>

          <h2>You can check</h2>
          <p>
            The code that receives submissions, stamps them and decides where they go is
            public. If you would rather read it than trust this page, it is in{" "}
            <TextLink href={GITHUB_URL} external>
              the repository
            </TextLink>
            .
          </p>

          <h2>Changes to this page</h2>
          <p>
            When this changes we will update the date at the top and say what changed rather
            than silently swapping the text. On 2026-12-06 we added how AI assistant
            connections handle permissions, credentials and shared data. On 2026-12-04 we added Headstream and its cookie,
            partial answers on multi-step forms, referrer and ad click ids, the 90-day limit on
            attached files and how deletion really works, and noted that Google sign-in is not
            switched on yet. The 2026-12-03 version replaced the one
            written for the waitlist, when the site collected nothing but an email address.
          </p>
        </Prose>
      </Container>
    </main>
  );
}
