import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";

export const metadata = docMetadata("zapier");

export default function ZapierPage() {
  return (
    <DocArticle slug="zapier">
      <p>
        Zapier connects Endpoint Forms to thousands of apps: add a lead to HubSpot, send a
        Gmail reply, create a Trello card. There is no Endpoint Forms app to install. You
        point an Endpoint Forms webhook at Zapier’s <strong>Webhooks by Zapier</strong>{" "}
        trigger, and every submission starts your Zap.
      </p>
      <p>
        Webhooks by Zapier is a premium Zapier app, so you need a paid Zapier plan.
      </p>

      <h2>1. Create the Zap’s trigger</h2>
      <ol>
        <li>In Zapier, create a Zap and click the <strong>Trigger</strong> step.</li>
        <li>Search for and choose <strong>Webhooks by Zapier</strong>.</li>
        <li>Set the trigger event to <strong>Catch Hook</strong> and click <strong>Continue</strong>.</li>
        <li>Leave <strong>Pick off a Child Key</strong> empty and click <strong>Continue</strong>.</li>
        <li>
          On the <strong>Test</strong> tab, copy the webhook URL. It starts with{" "}
          <code>https://hooks.zapier.com/hooks/catch/</code>.
        </li>
      </ol>

      <h2>2. Add it to your endpoint as a webhook</h2>
      <ol>
        <li>
          In Endpoint Forms, open the endpoint, then <strong>Add a destination</strong>{" "}
          (or <strong>Manage destinations</strong>).
        </li>
        <li>Choose <strong>Webhook</strong>, paste the Zapier URL and name it something like “Zapier: HubSpot”.</li>
        <li>
          Save. You are shown a signing secret once. Zapier does not need it, so you can
          close it.
        </li>
        <li>Press <strong>Send a test delivery</strong>. It should show Zapier’s <code>200</code> response.</li>
      </ol>

      <h2>3. Test the trigger and build the rest</h2>
      <ol>
        <li>Back in Zapier, click <strong>Test trigger</strong>. The test delivery appears.</li>
        <li>
          Zapier splits it into fields. Your form’s answers are under{" "}
          <strong>Submission Values</strong>, for example <strong>Submission Values
          Email</strong>. UTM tags are under <strong>Submission Attribution</strong>.
        </li>
        <li>Add your action steps, map the fields, and turn the Zap on.</li>
      </ol>
      <p>
        The test delivery uses sample answers (name, email, company and a note), not your
        form’s fields. To map your real fields, submit your form once after connecting,
        then test the trigger again and pick that submission.
      </p>

      <h2>Useful filters</h2>
      <ul>
        <li>
          <strong>Skip test deliveries:</strong> add a Filter step that continues only
          if <strong>Delivery Test</strong> is false.
        </li>
        <li>
          <strong>Only leads from people:</strong> continue only if{" "}
          <strong>Submission Origin</strong> exactly matches <code>human</code>. Treat it
          as a strong hint rather than proof.
        </li>
        <li>
          <strong>One Zap per form:</strong> each endpoint has its own destinations, so
          add the webhook only to the endpoints that should start this Zap.
        </li>
      </ul>

      <h2>If Zapier stops receiving submissions</h2>
      <p>
        Endpoint Forms retries a failed delivery four times over about an hour, then
        stops and marks it on the destination’s page, where <strong>Send again</strong>{" "}
        replays it. Zapier answers <code>404</code> once a Zap is turned off or deleted,
        and a 404 is not retried, so if deliveries start failing that way, check the Zap
        is on and the URL has not changed. Zapier changes the URL when a Zap moves to
        another owner. More on retries in the{" "}
        <TextLink href={docPath("webhooks")}>webhooks guide</TextLink>.
      </p>
    </DocArticle>
  );
}
