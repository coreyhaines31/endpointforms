import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";
import { EXAMPLE_ENDPOINT_URL } from "../_components/examples";

export const metadata = docMetadata("utm-tracking");

const pageUrlField = [
  `<input type="hidden" name="_page_url">`,
  `<script>`,
  `  document.querySelectorAll('input[name="_page_url"]').forEach(function (input) {`,
  `    input.value = window.location.href;`,
  `  });`,
  `</script>`,
].join("\n");

const CLICK_IDS = [
  ["gclid, gbraid, wbraid, dclid", "Google Ads"],
  ["fbclid", "Meta"],
  ["msclkid", "Microsoft Advertising"],
  ["li_fat_id", "LinkedIn"],
  ["ttclid", "TikTok"],
  ["twclid", "X"],
  ["rdt_cid", "Reddit"],
  ["epik", "Pinterest"],
  ["sccid", "Snapchat"],
  ["irclickid", "Impact"],
  ["obclid, tblci", "Outbrain, Taboola"],
] as const;

export default function UtmTrackingPage() {
  return (
    <DocArticle slug="utm-tracking">
      <p>
        Every submission records where the visitor came from: the five UTM tags (
        <code>utm_source</code>, <code>utm_medium</code>, <code>utm_campaign</code>,{" "}
        <code>utm_term</code>, <code>utm_content</code>), ad click IDs such as{" "}
        <code>gclid</code>, and the referring page. You see them in the inbox’s Source
        column, on each submission’s page, in exports and in every destination.
      </p>

      <h2>Where the tags are read from</h2>
      <p>
        A form post does not carry the address of the page it was on by itself, so
        Endpoint Forms looks in four places, in this order, and uses the first one that
        has a value:
      </p>
      <ol>
        <li>
          <strong>Fields in the form</strong> with those names, for example a hidden{" "}
          <code>utm_source</code> input. An empty hidden field is skipped rather than
          saved as blank, so a tracking script that failed to run does not wipe out the
          source.
        </li>
        <li>
          <strong>A hidden <code>_page_url</code> field</strong> holding the address of
          the page, tags included. This is the most reliable option for your own forms.
        </li>
        <li>
          <strong>The referring page</strong>, which browsers send in full only when the
          form posts to the same website. Since your endpoint is on a different address,
          do not rely on this one.
        </li>
        <li>
          <strong>The endpoint address itself.</strong> Tags written onto the form’s{" "}
          <code>action</code> are saved with every submission from that form.
        </li>
      </ol>

      <h2>Your own form: add a _page_url field</h2>
      <p>
        Paste this inside your form. It copies the page’s full address, including any UTM
        tags and click IDs, into the hidden field when the page loads:
      </p>
      <CopyBlock label="Page address field" code={pageUrlField} />
      <p>
        One limit to know: this reads the page the form is on. If visitors land on your
        home page with tags and then click through to a contact page, the tags are not on
        the contact page’s address any more. The hosted form’s script handles that case;
        on your own form, carry the tags between pages with your site’s own tracking, or
        put the form on the landing page.
      </p>

      <h2>A fixed source for one form</h2>
      <p>
        If a form only ever runs on one campaign page, you can write the tags onto its
        action instead:
      </p>
      <CopyBlock
        label="Tags on the action"
        code={`<form action="${EXAMPLE_ENDPOINT_URL}?utm_source=newsletter&utm_campaign=june" method="POST">`}
      />

      <h2>Forms we host</h2>
      <p>
        With the <strong>Inline</strong> or <strong>Popup</strong> embed, our script reads
        the tags from your page and hands them to the form, and remembers them for the
        rest of the visit, so a visitor who lands on one page and submits on another keeps
        their source. A <strong>Link</strong> gets the same treatment when the script is on
        the page. A <strong>plain iframe</strong> cannot read your page at all, so it
        carries no tags. The details are in{" "}
        <TextLink href={docPath("embed-modes")}>embed a hosted form</TextLink>.
      </p>

      <h2>Click IDs that are recognised</h2>
      <p>
        These land in their own column. A click ID that is not on this list, sent as a
        form field, is kept as an ordinary field, so nothing is lost.
      </p>
      <ul>
        {CLICK_IDS.map(([names, network]) => (
          <li key={names}>
            <code>{names}</code>: {network}
          </li>
        ))}
      </ul>
    </DocArticle>
  );
}
