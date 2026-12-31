import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { GITHUB_URL } from "@/lib/site";
import { DocArticle } from "../_components/doc-article";

export const metadata = docMetadata("webhooks");

/** Trimmed from docs/28-destinations.md, which is the contract. */
const payload = `{
  "type": "submission.created",
  "delivery": {
    "id": "dlv_XnQ2r8kLm4TpWvZ9",
    "attempt": 1,
    "sentAt": "2026-08-31T12:00:00.000Z",
    "test": false
  },
  "endpoint": { "id": "abc123def456", "name": "Contact form" },
  "submission": {
    "id": "sub_9Kd2mQ7rT4vX1nZa",
    "submittedAt": "2026-08-31T11:59:58.412Z",
    "origin": "human",
    "originReasons": [ … ],
    "verdict": "awaiting",
    "verdictValue": null,
    "verdictCurrency": null,
    "values": { "name": "Priya Raman", "email": "priya@example.com" },
    "attribution": {
      "utmSource": "google", "utmMedium": "cpc", "utmCampaign": "brand",
      "utmTerm": null, "utmContent": null,
      "clickIds": { "gclid": "Cj0KCQjw-brand-01" },
      "referrer": "https://www.google.com/"
    },
    "schemaVersionId": null
  }
}`;

const verify = `import { createHmac, timingSafeEqual } from "node:crypto";

// 1. Use the RAW request body. Parsing and re-serialising changes the bytes.
const raw = await readRawBody(req);
const ts = req.headers["x-endpoint-timestamp"];
const sent = req.headers["x-endpoint-signature"]; // "v1=abc123…"

// 2. Reject a stale timestamp. We allow 300 seconds.
if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return reject();

// 3. Recompute with the secret shown when you created the destination.
const expected = "v1=" + createHmac("sha256", secret).update(\`\${ts}.\${raw}\`).digest("hex");

// 4. Compare in constant time.
const a = Buffer.from(expected), b = Buffer.from(sent ?? "");
if (a.length !== b.length || !timingSafeEqual(a, b)) return reject();`;

const HEADERS = [
  ["x-endpoint-event", "submission.created"],
  ["x-endpoint-delivery-id", "dlv_…, the same on every retry of one delivery"],
  ["x-endpoint-attempt", "1, 2, 3 … counts up on each retry"],
  ["x-endpoint-timestamp", "Unix time in seconds"],
  ["x-endpoint-signature", "v1= followed by the signature"],
] as const;

export default function WebhooksPage() {
  return (
    <DocArticle slug="webhooks">
      <p>
        A webhook sends each submission to an address you choose, as it arrives. It is
        how you connect Endpoint Forms to a CRM, an automation tool such as{" "}
        <TextLink href={docPath("zapier")}>Zapier</TextLink>, or your own code. The
        setup is a few clicks; the details further down are for whoever builds the
        receiving end.
      </p>

      <h2>Add a webhook</h2>
      <ol>
        <li>Open the endpoint, then <strong>Add a destination</strong> (or <strong>Manage destinations</strong>).</li>
        <li>Choose <strong>Webhook</strong> and paste the address that should receive submissions.</li>
        <li>
          Optionally add extra headers, one per line, such as an{" "}
          <code>Authorization</code> header your receiver expects.
        </li>
        <li>
          Save. <strong>Copy the signing secret now</strong>: it is shown once and never
          again. You can rotate it later, which shows a new one once.
        </li>
        <li>
          Press <strong>Send a test delivery</strong>. You see the exact response your
          receiver gave, so you know it works before a real lead depends on it.
        </li>
      </ol>
      <p>A few rules for the address:</p>
      <ul>
        <li>It must start with <code>https://</code>.</li>
        <li>
          Redirects are not followed, so use the final address. A receiver that answers
          with a redirect counts as a failed delivery.
        </li>
        <li>
          No passwords in the address itself, such as <code>https://user:pass@…</code>.
          Use an extra header instead.
        </li>
      </ul>

      <h2>What is sent</h2>
      <p>
        A <code>POST</code> with a JSON body. Every key is always present, with{" "}
        <code>null</code> when there is no value, so the shape never changes between
        deliveries. <code>submission.values</code> holds your form’s fields exactly as
        submitted; uploaded files appear there as download links rather than the files
        themselves.
      </p>
      <CopyBlock label="Payload" code={payload} />
      <ul>
        <li>
          <code>origin</code> is how it arrived: <code>human</code>, <code>agent</code> or{" "}
          <code>unverified</code>. Route on it if you like, but do not treat{" "}
          <code>human</code> as a security check; it is a strong hint, not proof.
        </li>
        <li>
          <code>verdict</code> is the outcome, and is almost always <code>awaiting</code>{" "}
          when a lead first arrives.
        </li>
        <li>
          A test delivery has <code>{`"test": true`}</code> and a submission ID starting{" "}
          <code>sub_test</code>, so your receiver can ignore it.
        </li>
      </ul>

      <h2>Headers</h2>
      <ul>
        {HEADERS.map(([name, value]) => (
          <li key={name}>
            <code>{name}</code>: {value}
          </li>
        ))}
      </ul>
      <p>
        To avoid creating the same lead twice, store <code>x-endpoint-delivery-id</code>{" "}
        and ignore a delivery you have already seen. It stays the same across every retry.
      </p>

      <h2>Verifying the signature</h2>
      <p>
        Each delivery is signed with your destination’s secret, so your receiver can check
        it really came from Endpoint Forms. The signature is an HMAC-SHA256 of the
        timestamp header, a full stop, and the raw body. In Node.js:
      </p>
      <CopyBlock label="Verify a delivery" code={verify} />
      <p>
        Rotating the secret takes effect immediately, so update your receiver before you
        save the new one.
      </p>

      <h2>When a delivery fails</h2>
      <p>
        Every submission is saved before anything is sent, so a broken receiver never
        loses a lead. A failed delivery is retried four more times: after about 30
        seconds, 2 minutes, 10 minutes and 1 hour. Errors that waiting will not fix are
        not retried: a <code>401</code> or <code>403</code>, a <code>400</code> or{" "}
        <code>422</code>, and a <code>404</code> or <code>410</code>.
      </p>
      <p>
        The destination’s page shows every attempt, with the status and the response, and
        a <strong>Send again</strong> button for any delivery that gave up. If a
        destination starts failing, the endpoint’s page says so at the top.
      </p>
      <p>
        The full contract, including file links and every error type, is in{" "}
        <TextLink href={`${GITHUB_URL}/blob/development/docs/28-destinations.md`} external>
          the destinations reference on GitHub
        </TextLink>
        .
      </p>
    </DocArticle>
  );
}
