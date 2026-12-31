import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata } from "@/lib/docs";
import { HONEYPOT_FIELD, HONEYPOT_LABEL, HONEYPOT_STYLE_CSS } from "@/lib/spam/honeypot";
import { DocArticle } from "../_components/doc-article";

export const metadata = docMetadata("spam-protection");

const honeypot = [
  `<div style="${HONEYPOT_STYLE_CSS}">`,
  `  <label for="${HONEYPOT_FIELD}">${HONEYPOT_LABEL}</label>`,
  `  <input type="text" id="${HONEYPOT_FIELD}" name="${HONEYPOT_FIELD}" tabindex="-1" autocomplete="off">`,
  `</div>`,
].join("\n");

export default function SpamProtectionPage() {
  return (
    <DocArticle slug="spam-protection">
      <p>
        Every submission is checked for signs of spam as it arrives, and anything that
        looks like spam is <strong>flagged, never thrown away</strong>. A flagged
        submission stays in your inbox and your exports with a note saying exactly why it
        was flagged, and you can mark it as not spam. Losing a real lead to a filter is
        worse than reading one more junk message.
      </p>

      <h2>What is checked</h2>
      <p>
        Each check adds points, and a submission is flagged at 5 points. No single
        content check can flag a submission on its own; something about how it was sent
        has to be wrong too.
      </p>
      <ul>
        <li>
          <strong>Honeypot fields.</strong> Hidden fields a person never sees but a bot
          fills in. Forms we host include them automatically. Add one to your own form
          as shown below.
        </li>
        <li>
          <strong>Repeats.</strong> The same message sent again and again, or a burst of
          submissions from one sender in a short time.
        </li>
        <li>
          <strong>Content.</strong> Lots of links, HTML in a text box, known spam
          phrases, look-alike characters and keyboard-mash gibberish.
        </li>
        <li>
          <strong>Email addresses.</strong> Throwaway addresses from disposable email
          services.
        </li>
        <li>
          <strong>Speed.</strong> A form submitted faster than a person could read it.
          This needs the optional page token shown on your endpoint’s page under{" "}
          <strong>Help the Human stamp</strong>, and forms we host send it for you.
        </li>
      </ul>
      <p>
        You can also keep your own lists under <strong>Settings → Spam lists</strong>:
        email domains and IP addresses to always flag or never flag, and keywords to
        always flag. “Never flag” skips every check, which is the fix for a good customer
        who keeps getting caught.
      </p>

      <h2>Add the honeypot to your own form</h2>
      <p>
        Paste this anywhere inside your <code>&lt;form&gt;</code>. It is moved off-screen
        rather than hidden, because many bots skip fields that are hidden outright, and it
        tells anyone using a screen reader to leave it empty.
      </p>
      <CopyBlock label="Honeypot field" code={honeypot} />
      <p>
        Endpoint Forms also treats a field named <code>company_website</code> as a
        lighter decoy, because bots like the name. If your form genuinely asks for a
        company website under that name, rename the field to something like{" "}
        <code>website</code>, or build the form in Endpoint Forms, which knows the
        difference.
      </p>

      <h2>What happens to a flagged submission</h2>
      <ul>
        <li>It stays in the inbox, marked as spam, with each check and its points listed.</li>
        <li>
          It is still sent to your email and other destinations, like any other
          submission, so nothing disappears without you knowing. Email notifications put{" "}
          <code>[Spam]</code> at the start of the subject. Webhooks and other destinations
          receive it unmarked.
        </li>
        <li>You can mark it as not spam, or confirm it is spam, from the submission’s page.</li>
      </ul>

      <h2>CAPTCHA and Turnstile</h2>
      <p>
        Endpoint Forms does not check Cloudflare Turnstile, reCAPTCHA or hCaptcha tokens.
        If your form already sends one, it is saved like any other field, but nothing
        verifies it. Our{" "}
        <TextLink href="/spam/cloudflare-turnstile">Turnstile teardown</TextLink> explains
        what a challenge does and does not stop, and the{" "}
        <TextLink href="/spam">anti-spam guide</TextLink> compares twelve defenses.
      </p>

      <h2>Checking that email addresses are real</h2>
      <p>
        Each endpoint can optionally check one email field with{" "}
        <strong>Truelist</strong>, using your own Truelist account and API key. Turn it on
        under <strong>Email verification</strong> on the endpoint’s page and give it the
        field name, such as <code>email</code>. Every submission is still kept. You can
        choose to hold back destinations only for addresses Truelist reports as invalid;
        everything else is delivered with the result attached. Enabling it sends that
        field to Truelist and uses your Truelist allowance.
      </p>
    </DocArticle>
  );
}
