import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";
import { EXAMPLE_FORM_URL } from "../_components/examples";

export const metadata = docMetadata("framer");

export default function FramerInstallPage() {
  return (
    <DocArticle slug="framer">
      <p>
        On Framer, the way in is the <strong>Embed</strong> component. You build the form
        in Endpoint Forms, publish it, and show it on your Framer page.
      </p>

      <h2>Before you start: build and publish the form</h2>
      <p>
        On your endpoint’s page in the app, press <strong>Build a form</strong>, add your
        fields and publish. Your form now has its own address, shown in the builder’s{" "}
        <strong>Put it on your site</strong> panel.
      </p>

      <h2>Add it with the Embed component</h2>
      <ol>
        <li>In Framer, open the <strong>Insert</strong> menu and search for <strong>Embed</strong>.</li>
        <li>Drag the Embed component onto the page where the form should go.</li>
        <li>
          Leave it on <strong>URL</strong> and paste your form’s address with{" "}
          <code>?ef_embed=inline</code> on the end. That drops the form’s own page
          background so it sits flush in your design.
        </li>
        <li>
          Set the component’s width to fill its section, and give it a height tall
          enough for the whole form, including the submit button and any error messages.
        </li>
        <li>Publish, and fill in the form on the live page to check it.</li>
      </ol>
      <CopyBlock label="Embed URL" code={`${EXAMPLE_FORM_URL}?ef_embed=inline`} />

      <h2>What this cannot do: campaign tracking</h2>
      <p>
        A form in a frame cannot read the address of the page around it. So on Framer,{" "}
        <strong>UTM tags and click IDs on your page do not reach the submission</strong>,
        and the form cannot resize itself, which is why you set its height by hand.
      </p>
      <p>
        Pasting our inline snippet into the Embed component’s <strong>HTML</strong> option
        does not get around this. Framer runs that HTML inside a frame of its own, so the
        script sees that frame’s address rather than your page’s. Use the URL option above,
        which is simpler and behaves the same.
      </p>
      <p>
        If a page runs paid campaigns and you need the source on every lead, you can add
        fixed tags to the embed address yourself, for example{" "}
        <code>?ef_embed=inline&amp;utm_source=linkedin&amp;utm_campaign=spring</code>. Every
        submission from that embed then carries those tags. See{" "}
        <TextLink href={docPath("utm-tracking")}>UTM and click ID tracking</TextLink> for
        how tags are read, and{" "}
        <TextLink href={docPath("embed-modes")}>embed a hosted form</TextLink> for the
        other modes on sites that allow scripts.
      </p>
    </DocArticle>
  );
}
