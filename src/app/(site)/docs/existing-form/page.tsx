import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";
import { EXAMPLE_ENDPOINT_URL } from "../_components/examples";

export const metadata = docMetadata("existing-form");

const before = [
  `<form action="/old-form-handler.php" method="POST">`,
  `  <input type="text" name="name">`,
  `  <input type="email" name="email" required>`,
  `  <select name="budget">`,
  `    <option>Under $5k</option>`,
  `    <option>$5k or more</option>`,
  `  </select>`,
  `  <button type="submit">Request a quote</button>`,
  `</form>`,
].join("\n");

const after = [
  `<form action="${EXAMPLE_ENDPOINT_URL}" method="POST">`,
  `  <input type="text" name="name">`,
  `  <input type="email" name="email" required>`,
  `  <select name="budget">`,
  `    <option>Under $5k</option>`,
  `    <option>$5k or more</option>`,
  `  </select>`,
  `  <button type="submit">Request a quote</button>`,
  `</form>`,
].join("\n");

const fetchExample = [
  `const form = document.querySelector("#quote-form");`,
  ``,
  `form.addEventListener("submit", async (event) => {`,
  `  event.preventDefault();`,
  `  const response = await fetch(form.action, {`,
  `    method: "POST",`,
  `    body: new FormData(form),`,
  `    headers: { Accept: "application/json" },`,
  `  });`,
  `  const result = await response.json();`,
  `  if (result.ok) {`,
  `    form.replaceWith("Thanks, we got it.");`,
  `  } else {`,
  `    alert(result.error.message);`,
  `  }`,
  `});`,
].join("\n");

export default function ExistingFormPage() {
  return (
    <DocArticle slug="existing-form">
      <p>
        If your site already has a form, you do not need to rebuild it. Endpoint Forms
        accepts whatever a normal HTML form sends, so moving a form over is usually a
        one-line change. Your design, your fields and your page stay exactly as they
        are.
      </p>

      <h2>Change the action and the method</h2>
      <p>
        Copy your endpoint’s address from its page in the app. Then set the form’s{" "}
        <code>action</code> to that address and its <code>method</code> to{" "}
        <code>POST</code>. Here is a form before:
      </p>
      <CopyBlock label="Before" code={before} />
      <p>And after. Only the first line changed:</p>
      <CopyBlock label="After" code={after} />

      <h2>Check every field has a name</h2>
      <p>
        A field is only sent if it has a <code>name</code> attribute, and that name is
        what you will see in the inbox, the export and every destination. An input with
        only an <code>id</code> or a placeholder arrives empty-handed.
      </p>
      <ul>
        <li>Checkboxes or selects that share one name arrive as a list of every choice.</li>
        <li>
          Names are yours to choose. There is no list of fields to declare first, and a
          new field you add next month simply starts arriving.
        </li>
        <li>
          A few names starting with an underscore are instructions rather than answers,
          such as <code>_redirect</code> and <code>_page_url</code>. They are explained in
          the guides linked below.
        </li>
      </ul>

      <h2>File uploads</h2>
      <p>
        To accept files, add <code>enctype=&quot;multipart/form-data&quot;</code> to the
        form tag and use <code>&lt;input type=&quot;file&quot;&gt;</code>. A submission can
        carry up to 10 files, about 4 MB in total. A submission over that is refused
        with a message saying why, rather than kept with the file quietly dropped.
        Files appear as download links in the inbox and in destinations.
      </p>

      <h2>Recommended extras</h2>
      <ul>
        <li>
          <TextLink href={docPath("thank-you-page")}>A hidden <code>_redirect</code>{" "}
          field</TextLink> sends visitors to your own thank-you page.
        </li>
        <li>
          <TextLink href={docPath("utm-tracking")}>A hidden <code>_page_url</code>{" "}
          field</TextLink> makes sure UTM tags and click IDs from the page reach the lead.
        </li>
        <li>
          <TextLink href={docPath("spam-protection")}>A hidden <code>_ef_hp</code>{" "}
          field</TextLink> catches bots that fill in every input they find.
        </li>
      </ul>

      <h2>Moving from Formspree or a similar service</h2>
      <p>
        The change is the same: replace the old address in <code>action</code> with your
        endpoint’s. A hidden <code>_next</code> field keeps working as a thank-you
        redirect. A <code>_gotcha</code> honeypot field is accepted but not checked, so
        switch it to <code>_ef_hp</code>. Email notifications go to whoever created the
        endpoint until you change them.
      </p>

      <h2>Sending with JavaScript instead</h2>
      <p>
        If your page submits the form with <code>fetch</code> rather than a normal page
        load, you get a short JSON answer back instead of a redirect. The endpoint
        accepts requests from any website, so there is nothing to allow-list. This is for
        whoever builds your site:
      </p>
      <CopyBlock label="Submit with fetch" code={fetchExample} />
      <p>
        A successful answer looks like <code>{`{"ok": true, "id": "…"}`}</code>. A refusal
        has <code>{`"ok": false`}</code> and an <code>error</code> with a plain message,
        such as a file that is too large. You can also post JSON with a{" "}
        <code>Content-Type: application/json</code> header.
      </p>
    </DocArticle>
  );
}
