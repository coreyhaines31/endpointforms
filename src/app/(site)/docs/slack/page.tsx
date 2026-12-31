import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";

export const metadata = docMetadata("slack");

export default function SlackPage() {
  return (
    <DocArticle slug="slack">
      <p>
        Post every submission to a Slack channel, so your team sees new leads where they
        already talk. It uses a Slack incoming webhook, which takes a minute to create and
        needs no app approval from us.
      </p>

      <h2>1. Create an incoming webhook in Slack</h2>
      <p>
        In Slack, create an incoming webhook for the channel you want, following Slack’s
        own guide to incoming webhooks. You need permission to add apps to your Slack
        workspace, or an admin who can. Slack gives you a URL that starts with{" "}
        <code>https://hooks.slack.com/</code>.
      </p>

      <h2>2. Add it to your endpoint</h2>
      <ol>
        <li>
          In Endpoint Forms, open the endpoint, then <strong>Add a destination</strong> (or{" "}
          <strong>Manage destinations</strong>).
        </li>
        <li>Choose <strong>Slack</strong> and paste the incoming webhook URL.</li>
        <li>Give it a name such as “#leads”, and save.</li>
        <li>Press <strong>Send a test delivery</strong> and check the message arrives in the channel.</li>
      </ol>

      <h2>What the message shows</h2>
      <p>
        Each message leads with how the submission arrived (Human, Agent or Unverified)
        and the endpoint’s name, then up to the first ten answers, so you can tell a real
        enquiry from noise at a glance. The full submission is always in the inbox.
      </p>

      <h2>Keep the URL private</h2>
      <p>
        Anyone with an incoming webhook URL can post to that channel, so Endpoint Forms
        treats it like a password: it is hidden after you save and never shown in the
        delivery log. To change it, paste a new one into the destination’s settings. Only{" "}
        <code>hooks.slack.com</code> addresses are accepted, so a typo cannot send your
        leads somewhere else.
      </p>
      <p>
        If Slack starts refusing messages, for example because the channel was archived,
        the destination shows as failing and the endpoint’s page tells you. Submissions
        are still saved, and missed ones can be sent again from the delivery log once it
        is fixed. For notifications that do not depend on Slack, keep{" "}
        <TextLink href={docPath("email-notifications")}>email notifications</TextLink> on
        as well.
      </p>
    </DocArticle>
  );
}
