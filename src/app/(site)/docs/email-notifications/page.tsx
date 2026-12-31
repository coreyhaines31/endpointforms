import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";

export const metadata = docMetadata("email-notifications");

export default function EmailNotificationsPage() {
  return (
    <DocArticle slug="email-notifications">
      <p>
        When you create an endpoint, it comes with an email notification already switched
        on, sent to you. You do not have to set anything up for the first submission to
        reach somebody.
      </p>

      <h2>What the email looks like</h2>
      <ul>
        <li>
          It comes from <code>notifications@mail.endpointforms.com</code>. If you do not
          see it, check spam and add that address to your contacts.
        </li>
        <li>
          The subject starts with how the submission arrived (Human, Agent or
          Unverified), then names the endpoint and, when the form collected one, the
          person’s name or email.
        </li>
        <li>
          A submission flagged as spam is still emailed, with <code>[Spam]</code> at the
          start of the subject, so you can filter it in your mail app.
        </li>
        <li>
          The body lists every field that was submitted, and the UTM source and campaign
          when the submission has them.
        </li>
        <li>
          <strong>Open in Endpoint Forms</strong> takes you to the submission in the app,
          where you can see how it arrived, its spam checks and its outcome.
        </li>
        <li>
          <strong>Replying goes to the person who filled in the form</strong>, when the
          form has a field called <code>email</code>, <code>work_email</code> or{" "}
          <code>workEmail</code> with a valid address in it.
        </li>
      </ul>

      <h2>Change who gets it</h2>
      <p>
        The notification is an ordinary email destination named after its address, such
        as “Email to you@yourcompany.com”. Open the endpoint, then{" "}
        <strong>Manage destinations</strong>, and you can:
      </p>
      <ul>
        <li>
          Send it to more people. Add addresses separated by commas. Each address has to
          belong to a member of your workspace, so invite colleagues under{" "}
          <strong>Members</strong> first.
        </li>
        <li>Set your own subject line.</li>
        <li>Pause it, rename it or remove it.</li>
        <li>
          Press <strong>Send a test delivery</strong> to receive a sample email, clearly
          marked as a test.
        </li>
      </ul>
      <p>
        You can add more email destinations to the same endpoint, for example one for
        sales and one for support.
      </p>

      <h2>If nobody is being told</h2>
      <p>
        If you pause or remove every destination on an endpoint, its page says so at the
        top: submissions are still saved, but nobody is notified. Each destination also
        has a delivery log showing every email sent, whether it worked, and a button to
        send it again.
      </p>

      <h2>Not getting the email?</h2>
      <ul>
        <li>Check your spam or promotions folder for the sender above.</li>
        <li>
          Open the endpoint’s destinations and look at the email destination’s delivery
          log. It says whether the email was sent and, if not, why.
        </li>
        <li>
          Check the submission reached the inbox at all. If it did not, the problem is the
          form; see the <TextLink href="/support">support page</TextLink>.
        </li>
        <li>
          Want a second channel that does not depend on email? Add{" "}
          <TextLink href={docPath("slack")}>Slack</TextLink>.
        </li>
      </ul>
    </DocArticle>
  );
}
