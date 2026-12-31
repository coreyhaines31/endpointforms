import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";
import { EXAMPLE_ENDPOINT_URL } from "../_components/examples";

export const metadata = docMetadata("thank-you-page");

const form = [
  `<form action="${EXAMPLE_ENDPOINT_URL}" method="POST">`,
  `  <input type="hidden" name="_redirect" value="https://www.yoursite.com/thank-you">`,
  `  <input type="email" name="email" required>`,
  `  <button type="submit">Send</button>`,
  `</form>`,
].join("\n");

export default function ThankYouPage() {
  return (
    <DocArticle slug="thank-you-page">
      <p>
        After someone submits your form, their browser goes to a thank-you page. By
        default that is ours: a short page that says the response was sent. To send them
        to a page on your own site instead, which is also where most people fire a
        conversion pixel, set it on the endpoint in the app, or add one hidden field to
        your form.
      </p>

      <h2>Set it in the app</h2>
      <ol>
        <li>Open <strong>Endpoints</strong> and choose the endpoint.</li>
        <li>
          Under <strong>Thank-you page</strong>, paste the full address of your page,
          starting with <code>https://</code>.
        </li>
        <li>Press <strong>Save</strong>.</li>
      </ol>
      <p>
        It applies to the form we host and to your own HTML forms that post to the
        endpoint. To go back to our page, press <strong>Use the default page</strong>.
        Only addresses starting with <code>https://</code> or <code>http://</code> are
        accepted.
      </p>

      <h2>Or add a hidden _redirect field</h2>
      <p>
        Put this inside your form, with the full address of your thank-you page as the
        value:
      </p>
      <CopyBlock label="Form with a thank-you redirect" code={form} />
      <p>
        The field wins over the setting in the app, so you can send one form somewhere
        different from the rest. A <code>_next</code> field does the same thing, so a
        form moved from Formspree keeps working.
      </p>

      <h2>Rules that keep it working</h2>
      <ul>
        <li>
          <strong>Use the full address</strong>, starting with <code>https://</code>. A
          short path like <code>/thank-you</code> would be read as a page on the form’s
          address rather than on your site.
        </li>
        <li>
          <strong>Keep it on the same site as the form.</strong> To stop anyone using your
          form to bounce people to a stranger’s site, the redirect has to go to the same
          website the form was submitted from. A form on <code>www.yoursite.com</code>{" "}
          can send people to any page on <code>www.yoursite.com</code>, but not on{" "}
          <code>yoursite.com</code> without the www, which counts as a different site.
        </li>
        <li>
          <strong>A redirect that breaks a rule is ignored, not an error.</strong> The
          submission is still saved and the visitor sees our default thank-you page, so
          if you see that page after testing, check the address first.
        </li>
      </ul>

      <h2>Forms we host</h2>
      <p>
        A form built in Endpoint Forms shows its own thank-you message after submitting,
        unless you set a thank-you page in the app, in which case people go there. When
        the form is embedded on your site, it keeps showing its message inside the embed,
        because most sites cannot be opened inside one. The <code>_redirect</code> field
        is for forms on your own pages.
      </p>

      <h2>Submitting with JavaScript</h2>
      <p>
        A form sent with <code>fetch</code> gets a JSON answer instead of a redirect, even
        if it includes <code>_redirect</code>. Your script decides what to show next. See{" "}
        <TextLink href={docPath("existing-form")}>pointing an existing form</TextLink>.
      </p>
    </DocArticle>
  );
}
