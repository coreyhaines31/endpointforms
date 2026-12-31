import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { cspDirectives } from "@/lib/embed/snippets";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";
import { EXAMPLE_HTML_FORM, EXAMPLE_ORIGIN, exampleSnippet } from "../_components/examples";

export const metadata = docMetadata("html");

export default function HtmlInstallPage() {
  const inline = exampleSnippet("inline");

  return (
    <DocArticle slug="html">
      <p>
        On a site where you can edit the HTML, there are two ways in. Use your own form
        when you want full control of how it looks. Embed the form we host when you would
        rather design it in Endpoint Forms and paste one snippet.
      </p>

      <h2>Option 1: your own form</h2>
      <p>
        Paste this where the form should appear, then style it like the rest of your
        page. The address in <code>action</code> is your endpoint’s; copy the real one
        from its page in the app.
      </p>
      <CopyBlock label="Form" code={EXAMPLE_HTML_FORM} />
      <p>
        Add any fields you like, as long as each has a <code>name</code>. The guide to{" "}
        <TextLink href={docPath("existing-form")}>pointing an existing form</TextLink>{" "}
        covers file uploads and submitting with JavaScript.
      </p>

      <h2>Option 2: embed the form we host</h2>
      <p>
        On the endpoint page, press <strong>Build a form</strong>, add your fields and
        publish. The builder’s <strong>Put it on your site</strong> panel then gives you
        the snippet for your form. The inline one looks like this:
      </p>
      <CopyBlock label={`${inline.label} snippet`} code={inline.code} />
      <p>
        Put the <code>div</code> where the form should appear. The script can go right
        after it or at the end of the page, and it only needs to be on the page once,
        however many forms you embed. It sizes the form to fit and passes your UTM tags
        through. The other three ways to embed are compared in{" "}
        <TextLink href={docPath("embed-modes")}>embed a hosted form</TextLink>.
      </p>

      <h2>If your site has a Content Security Policy</h2>
      <p>
        Most sites do not, and can skip this. If yours sends a{" "}
        <code>Content-Security-Policy</code> header, allow your workspace’s form address
        for scripts and frames:
      </p>
      <CopyBlock label="CSP directives" code={cspDirectives(EXAMPLE_ORIGIN)} />
      <p>
        No <code>&apos;unsafe-inline&apos;</code> is needed. A plain HTML form posting to
        your endpoint needs <code>form-action</code> to allow the same address if your
        policy sets one.
      </p>
    </DocArticle>
  );
}
