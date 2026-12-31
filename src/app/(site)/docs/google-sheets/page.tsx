import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";

export const metadata = docMetadata("google-sheets");

export default function GoogleSheetsPage() {
  return (
    <DocArticle slug="google-sheets">
      <p>
        Keep the spreadsheet your team already works from. Connect it to an endpoint and
        every submission is added as a new row, under the right columns, as it arrives.
      </p>

      <h2>Connect a sheet</h2>
      <ol>
        <li>Open the spreadsheet in Google Sheets and copy its address from the browser.</li>
        <li>
          In Endpoint Forms, open the endpoint, then <strong>Add a destination</strong> and
          choose <strong>Google Sheets</strong>.
        </li>
        <li>
          Paste the spreadsheet link. Optionally type the name of the tab to write to;
          leave it empty for the first tab.
        </li>
        <li>
          Press <strong>Continue to Google</strong> and approve access on Google’s own
          screen, with an account that can edit the sheet.
        </li>
        <li>
          Back in Endpoint Forms, press <strong>Send a test delivery</strong>. It adds one
          obviously fake row you can delete, and proves rows can be written.
        </li>
      </ol>

      <h2>How rows and columns work</h2>
      <ul>
        <li>
          The tab’s first row is the header. Each submission is written under the column
          with the same name as the field, ignoring capital letters, so a field called{" "}
          <code>email</code> fills an <code>Email</code> column.
        </li>
        <li>
          <strong>Reorder columns whenever you like.</strong> The order is read fresh for
          every submission.
        </li>
        <li>
          A field with no column gets one, added at the right-hand end. An empty tab gets
          a full header on the first submission.
        </li>
        <li>
          Every row also gets <code>Submitted at</code>, <code>Origin</code> and{" "}
          <code>Submission ID</code>, plus UTM columns once a submission has tags.
        </li>
        <li>
          Columns you add yourself, such as “Called back?”, are left alone, so your team
          can work in the same sheet.
        </li>
        <li>
          Renaming a header breaks the match: the next submission adds a new column with
          the field’s name.
        </li>
        <li>
          Values are written as plain text, never as formulas, so a submission cannot run
          anything in your sheet. Dates arrive as text such as{" "}
          <code>2026-08-31T11:59:58.412Z</code>, which sorts correctly and formats in one
          click.
        </li>
        <li>An uploaded file is written as its name and a download link, which expires.</li>
      </ul>

      <h2>If it stops working</h2>
      <p>
        Google can withdraw access for reasons outside Endpoint Forms, such as a password
        change or access removed in your Google account. The destination then shows as
        disconnected, with a <strong>Reconnect Google</strong> button at the top of its
        page. Reconnecting keeps its history, and submissions that missed the sheet can be
        sent again from the delivery log. A renamed tab, a sheet that was unshared, or a
        deleted spreadsheet each show a plain message saying which it was.
      </p>
      <p>
        Every submission is still saved in the inbox whatever happens to the sheet. For
        a one-off copy of everything, use{" "}
        <TextLink href={docPath("export")}>CSV export</TextLink>.
      </p>
    </DocArticle>
  );
}
