import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";
import { EXAMPLE_HTML_FORM, exampleSnippet } from "../_components/examples";

export const metadata = docMetadata("wordpress");

export default function WordPressInstallPage() {
  const inline = exampleSnippet("inline");

  return (
    <DocArticle slug="wordpress">
      <p>
        In the WordPress block editor, both ways of using Endpoint Forms go through the{" "}
        <strong>Custom HTML</strong> block. No plugin is needed.
      </p>

      <h2>Add the Custom HTML block</h2>
      <ol>
        <li>Open the page or post in the editor.</li>
        <li>Click the <strong>+</strong> block inserter and search for “HTML”.</li>
        <li>Choose <strong>Custom HTML</strong>.</li>
        <li>Paste one of the snippets below, then use <strong>Preview</strong> to check it.</li>
        <li>Update or publish the page.</li>
      </ol>

      <h2>Option 1: a form styled by your theme</h2>
      <p>
        Paste a plain form with your endpoint’s address in <code>action</code>. Your
        theme styles it like any other form on the site.
      </p>
      <CopyBlock label="Form" code={EXAMPLE_HTML_FORM} />
      <p>
        Add or rename fields freely; each needs a <code>name</code>. See{" "}
        <TextLink href={docPath("existing-form")}>pointing an existing form</TextLink> for
        file uploads and hidden fields.
      </p>

      <h2>Option 2: embed the form we host</h2>
      <p>
        Build and publish the form from your endpoint’s page in the app, then paste the{" "}
        <strong>Inline</strong> snippet from the builder’s{" "}
        <strong>Put it on your site</strong> panel:
      </p>
      <CopyBlock label={`${inline.label} snippet`} code={inline.code} />

      <h2>If the code disappears when you save</h2>
      <p>
        WordPress removes <code>&lt;form&gt;</code>, <code>&lt;script&gt;</code> and{" "}
        <code>&lt;iframe&gt;</code> tags for accounts that are not allowed to post them.
      </p>
      <ul>
        <li>
          On <strong>WordPress.com</strong>, those tags need a paid plan with hosting
          features switched on.
        </li>
        <li>
          On your own WordPress install, Administrators and Editors can post them on a
          single site. On a multisite network only Super Admins can, so ask whoever runs
          the network.
        </li>
      </ul>
      <p>
        If you cannot add a script at all, the <strong>Link</strong> mode in{" "}
        <TextLink href={docPath("embed-modes")}>embed a hosted form</TextLink> works with
        an ordinary button or link to your form’s address.
      </p>
    </DocArticle>
  );
}
