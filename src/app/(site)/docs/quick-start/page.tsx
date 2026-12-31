import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { APP_URL } from "@/lib/site";
import { DocArticle } from "../_components/doc-article";
import { EXAMPLE_ENDPOINT_URL, EXAMPLE_HTML_FORM } from "../_components/examples";

export const metadata = docMetadata("quick-start");

export default function QuickStartPage() {
  return (
    <DocArticle slug="quick-start">
      <p>
        Endpoint Forms gives your form somewhere to send its answers. You keep the form
        on your own site, or let us host one, and every submission lands in an inbox,
        reaches your email, and can go on to your other tools. Four steps get you there.
      </p>

      <h2>1. Create an account and a workspace</h2>
      <p>
        <TextLink href={`${APP_URL.replace(/\/+$/, "")}/signup`} prefetch={false}>
          Sign up
        </TextLink>{" "}
        with your work email and a password. You are then asked to name a workspace,
        usually your company or your client. The workspace URL you pick becomes part of
        every form address, for example <code>acme.endpointforms.app</code>, so choose
        one you are happy to show on a website.
      </p>

      <h2>2. Create an endpoint</h2>
      <p>
        An endpoint is the web address one form sends its answers to. Open{" "}
        <strong>Endpoints</strong>, type a name such as “Contact form” and press{" "}
        <strong>Create endpoint</strong>. That is the whole setup: there are no fields to
        declare first.
      </p>
      <p>
        The endpoint starts with one email notification already switched on, to you, so
        the first submission reaches somebody. See{" "}
        <TextLink href={docPath("email-notifications")}>email notifications</TextLink> to
        change it.
      </p>

      <h2>3. Put the form on your page</h2>
      <p>
        The endpoint’s page shows a ready-made form with your address already in it.
        Paste it into your page, or change the <code>action</code> of a form you already
        have to the same address:
      </p>
      <CopyBlock label="Example form" code={EXAMPLE_HTML_FORM} />
      <p>
        Every field’s <code>name</code> becomes a column in your inbox, so name them for
        what they hold: <code>email</code>, <code>company</code>, <code>budget</code>.
        Using a site builder? There are guides for{" "}
        <TextLink href={docPath("webflow")}>Webflow</TextLink>,{" "}
        <TextLink href={docPath("framer")}>Framer</TextLink> and{" "}
        <TextLink href={docPath("wordpress")}>WordPress</TextLink>. Would rather not touch
        the form’s HTML at all? Press <strong>Build a form</strong> on the endpoint page
        and <TextLink href={docPath("embed-modes")}>embed the form we host</TextLink>{" "}
        instead.
      </p>

      <h2>4. Send a test and see it arrive</h2>
      <p>
        Fill in the form on your page and press submit. You land on a thank-you page,
        and the submission appears in your <strong>Submissions</strong> inbox within
        seconds. No page yet? Paste this into a terminal, using the address from your
        endpoint page:
      </p>
      <CopyBlock
        label="Test with curl"
        code={[
          `curl -X POST ${EXAMPLE_ENDPOINT_URL} \\`,
          `  -d "email=you@example.com" \\`,
          `  -d "message=Testing the endpoint"`,
        ].join("\n")}
      />
      <p>
        Each submission in the inbox carries an Origin stamp: <strong>Human</strong>,{" "}
        <strong>Agent</strong> or <strong>Unverified</strong>, which says how it arrived.
        A curl test is stamped Unverified, because no browser sent it. That is expected.
      </p>

      <h2>What to do next</h2>
      <ul>
        <li>
          <TextLink href={docPath("thank-you-page")}>Send visitors to your own thank-you
          page</TextLink> after they submit.
        </li>
        <li>
          <TextLink href={docPath("utm-tracking")}>Make sure UTM tags and click IDs
          arrive</TextLink> with each lead.
        </li>
        <li>
          <TextLink href={docPath("spam-protection")}>Add the hidden honeypot field</TextLink>{" "}
          to catch bots.
        </li>
        <li>
          Send leads to <TextLink href={docPath("zapier")}>Zapier</TextLink>,{" "}
          <TextLink href={docPath("google-sheets")}>Google Sheets</TextLink>,{" "}
          <TextLink href={docPath("slack")}>Slack</TextLink> or any{" "}
          <TextLink href={docPath("webhooks")}>webhook</TextLink>.
        </li>
      </ul>
    </DocArticle>
  );
}
