import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";
import { EXAMPLE_ENDPOINT_URL, exampleSnippet } from "../_components/examples";

export const metadata = docMetadata("webflow");

export default function WebflowInstallPage() {
  const inline = exampleSnippet("inline");

  return (
    <DocArticle slug="webflow">
      <p>
        There are two ways to use Endpoint Forms on Webflow. Keep the form you designed
        in Webflow and change where it sends its answers, or embed a form we host with a
        Code Embed element. The first keeps Webflow’s styling; the second keeps the form
        itself in Endpoint Forms.
      </p>

      <h2>Option 1: send your Webflow form to Endpoint Forms</h2>
      <ol>
        <li>Copy your endpoint’s address from its page in the app.</li>
        <li>In the Webflow Designer, select the <strong>Form Block</strong> (not the form’s fields).</li>
        <li>
          Open its settings. Set <strong>Action</strong> to your endpoint’s address and{" "}
          <strong>Method</strong> to <strong>POST</strong>.
        </li>
        <li>
          Select each input and check its <strong>Name</strong> in the settings panel.
          That name is the column you will see in the inbox, so rename “Field 2” to
          something like <code>company</code>.
        </li>
        <li>Publish the site and send a test submission from the live page.</li>
      </ol>
      <CopyBlock label="Action" code={EXAMPLE_ENDPOINT_URL} />
      <p>
        With a custom action, the browser leaves the page when someone submits, so
        Webflow’s own success message does not appear and the submission is not stored
        in Webflow. Visitors land on our thank-you page unless you{" "}
        <TextLink href={docPath("thank-you-page")}>send them to your own</TextLink>. To
        do that, drop a Code Embed element inside the Form Block containing:
      </p>
      <CopyBlock
        label="Thank-you redirect"
        code={`<input type="hidden" name="_redirect" value="https://www.yoursite.com/thank-you">`}
      />
      <p>
        The same trick adds the{" "}
        <TextLink href={docPath("spam-protection")}>honeypot field</TextLink> and the{" "}
        <TextLink href={docPath("utm-tracking")}>page address for campaign tracking</TextLink>.
      </p>

      <h2>Option 2: embed a hosted form with a Code Embed element</h2>
      <ol>
        <li>
          On the endpoint page in the app, press <strong>Build a form</strong>, add your
          fields and publish.
        </li>
        <li>
          Copy the <strong>Inline</strong> snippet from the builder’s{" "}
          <strong>Put it on your site</strong> panel.
        </li>
        <li>
          In Webflow, open the <strong>Add</strong> panel and drag a{" "}
          <strong>Code Embed</strong> element onto the page where the form should go.
        </li>
        <li>Paste the snippet, then save and close.</li>
        <li>Publish, and check the form on the live site.</li>
      </ol>
      <CopyBlock label={`${inline.label} snippet`} code={inline.code} />
      <p>
        The Designer shows a placeholder instead of the form, because Webflow does not run
        scripts on the canvas. The form appears in preview and on the published site. If
        you embed forms on several pages, you can put the <code>&lt;script&gt;</code> line
        once in <strong>Site settings → Custom code → Footer code</strong> and keep only
        the <code>div</code> in each Code Embed.
      </p>
      <p>
        Webflow only offers Code Embed elements and custom code on paid plans. On a plan
        without them, use option 1, or the <strong>Link</strong> mode from{" "}
        <TextLink href={docPath("embed-modes")}>embed a hosted form</TextLink> on an
        ordinary button.
      </p>
    </DocArticle>
  );
}
