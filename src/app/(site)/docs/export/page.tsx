import { TextLink } from "@/components/text-link";
import { docMetadata, docPath } from "@/lib/docs";
import { DocArticle } from "../_components/doc-article";

export const metadata = docMetadata("export");

export default function ExportPage() {
  return (
    <DocArticle slug="export">
      <p>
        Your submissions are yours to take with you. Every workspace can export them as a
        CSV file for spreadsheets or a JSON file for developers, and exports are never
        behind a paid plan.
      </p>

      <h2>Download an export</h2>
      <ol>
        <li>Open <strong>Submissions</strong>.</li>
        <li>
          Optionally, filter first: by endpoint, date range, how a submission arrived, its
          outcome, whether it is spam, or words in its answers. The export contains exactly what the filter
          shows.
        </li>
        <li>Press <strong>Export CSV</strong> or <strong>Export JSON</strong>.</li>
      </ol>
      <p>
        One file holds up to the 10,000 most recent matching submissions. For more, export
        in date ranges, or use the <TextLink href={docPath("api")}>API</TextLink>.
      </p>

      <h2>What is in the CSV</h2>
      <ul>
        <li>One row per submission, newest first.</li>
        <li>
          The details we record: submission ID, time received, endpoint, how it arrived
          (Origin), its outcome if one was recorded, the five UTM tags, click IDs,
          referring page and browser.
        </li>
        <li>
          One column per form field, named <code>field.</code> plus the field’s name, for
          example <code>field.email</code>. Fields only some submissions had are still
          columns, empty where a submission did not include them.
        </li>
        <li>
          Uploaded files get two columns: the file name, and a download link in{" "}
          <code>field.&lt;name&gt;.url</code>. Links expire, after seven days by default, and each new
          export creates fresh ones.
        </li>
        <li>Email verification results, when that is switched on for the endpoint.</li>
        <li>
          Spam: <code>spam_flagged</code> is <code>true</code> when the submission counts
          as spam, the same as the Spam mark in the inbox. <code>spam_state</code> says
          why: <code>flagged</code> by the spam checks, <code>confirmed_spam</code> or{" "}
          <code>not_spam</code> when you marked it, or <code>clear</code>.{" "}
          <code>spam_score</code> is the points the checks added up. To leave spam out,
          choose <strong>Hide spam</strong> in the filter before exporting.
        </li>
      </ul>
      <p>
        The JSON file has the same details, with the spam result under{" "}
        <code>spam</code> and each check it ran.
      </p>
      <p>
        The file opens cleanly in Excel, Google Sheets and Numbers, including names with
        accents and other non-English characters.
      </p>

      <h2>Unfinished multi-step forms</h2>
      <p>
        If you use a form with several screens, the inbox has a second tab for visits that
        started but never submitted. It has its own export, and those visits are never
        mixed into your submission counts.
      </p>

      <h2>Keeping a sheet up to date instead</h2>
      <p>
        If you export regularly to paste into a spreadsheet,{" "}
        <TextLink href={docPath("google-sheets")}>connect Google Sheets</TextLink> and each
        submission is added as a row as it arrives.
      </p>
    </DocArticle>
  );
}
