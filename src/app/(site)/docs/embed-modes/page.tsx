import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { cspDirectives, embedSnippets } from "@/lib/embed/snippets";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";
import {
  EXAMPLE_ENDPOINT_ID,
  EXAMPLE_FORM_URL,
  EXAMPLE_ORIGIN,
} from "../_components/examples";

export const metadata = docMetadata("embed-modes");

/** Whether each mode carries UTM tags and click IDs, in one line for the table. */
const tracking: Record<string, string> = {
  link: "Only with the script on the page",
  iframe: "No",
  inline: "Yes",
  popup: "Yes",
};

const sizing: Record<string, string> = {
  link: "Opens its own page",
  iframe: "Fixed height you choose",
  inline: "Resizes to fit",
  popup: "Resizes to fit",
};

export default function EmbedModesPage() {
  const snippets = embedSnippets(EXAMPLE_ORIGIN, EXAMPLE_ENDPOINT_ID);

  return (
    <DocArticle slug="embed-modes">
      <p>
        When you build a form in Endpoint Forms, we host it at its own address, such as{" "}
        <code>{EXAMPLE_FORM_URL}</code>, and you can put it on your site four ways. Build
        and publish the form from your endpoint’s page with{" "}
        <strong>Build a form</strong>; the builder’s <strong>Put it on your site</strong>{" "}
        panel has all four snippets with your real addresses in them.
      </p>
      <p>
        They differ in one way that matters to a marketer: whether the UTM tags and ad
        click IDs on your page reach the submission. A form in a frame cannot read the
        address of the page around it. Our small script reads it for the form, so the
        modes that load the script keep your tracking and the ones that do not lose it.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
          <caption className="sr-only">
            The four embed modes compared on campaign tracking and sizing.
          </caption>
          <thead>
            <tr className="border-y border-border">
              {["Mode", "Keeps UTM tags and click IDs", "Size"].map((heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="py-3 pr-6 font-mono text-label font-medium uppercase text-muted-foreground"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {snippets.map((snippet) => (
              <tr key={snippet.id} className="border-b border-border">
                <th scope="row" className="py-3 pr-6 font-medium text-foreground">
                  {snippet.label}
                </th>
                <td className="py-3 pr-6 text-muted-foreground">{tracking[snippet.id]}</td>
                <td className="py-3 pr-6 text-muted-foreground">{sizing[snippet.id]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {snippets.map((snippet) => (
        <section key={snippet.id} className="flex flex-col gap-5">
          <h2 className="mt-12 text-h3">{snippet.label}</h2>
          <p>{snippet.summary}</p>
          <p>
            <strong>What it does not do:</strong> {snippet.caveat}
          </p>
          <CopyBlock label={`${snippet.label} snippet`} code={snippet.code} />
        </section>
      ))}

      <h2>Which one to choose</h2>
      <ul>
        <li>
          <strong>Inline</strong>, unless something stops you. It looks like part of your
          page and keeps your tracking.
        </li>
        <li>
          <strong>Popup</strong> for a “Get a quote” button. The form loads only when
          someone clicks.
        </li>
        <li>
          <strong>Link</strong> for emails, QR codes and social bios, where nothing else
          works.
        </li>
        <li>
          <strong>Plain iframe</strong> only when your site will not let you add a script.
          It is also what the <TextLink href={docPath("framer")}>Framer guide</TextLink>{" "}
          uses, because Framer runs embedded code in a frame of its own.
        </li>
      </ul>

      <h2>Filling in fields from a link</h2>
      <p>
        Add a field’s name to the form’s address and that field arrives filled in, for
        example <code>{`${EXAMPLE_FORM_URL}?email=ada@example.com`}</code>. This only works
        for fields the visitor can see and change. A hidden field is never filled from a
        link, because the visitor could not check what was put there.
      </p>

      <h2>If your site sets a Content Security Policy</h2>
      <p>Allow your workspace’s form address for scripts and frames:</p>
      <CopyBlock label="CSP directives" code={cspDirectives(EXAMPLE_ORIGIN)} />
    </DocArticle>
  );
}
