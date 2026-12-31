/**
 * The first-run setup checklist on the workspace overview.
 *
 * A new workspace has one job: get its first real submission. This turns what
 * the workspace already holds into the five steps to that point, each done or
 * not done, so the overview can say what is left in plain words.
 *
 * Every "done" is read from data the product already stores. Nothing here adds
 * a column or records that a person clicked a step: an endpoint exists or it
 * does not, a submission came from a web page or it did not. The one exception
 * is "seen the inbox", which no row records. A browser-local flag covers it,
 * and so does any recorded outcome, because nobody records an outcome without
 * having looked at the lead.
 *
 * Pure and dependency-free, so `tests/setup-checklist.test.mts` can drive every
 * state without a database or a browser.
 */

export type SetupFacts = {
  /** Endpoints that are not archived. */
  endpointCount: number;
  /** Public id of the newest live endpoint, where the step links point. */
  firstEndpointPublicId: string | null;
  /** Live endpoints with a published form, which we host. */
  hostedFormCount: number;
  /** Public id of the newest live endpoint that has a hosted form. */
  firstHostedFormPublicId: string | null;
  submissionCount: number;
  /**
   * Submissions that carried a referrer: a page, a `_page_url` field or an
   * `Origin` header. A form on a website sends one; a bare curl test does not.
   */
  webSubmissionCount: number;
  /** Submissions with an outcome recorded (won, lost or disqualified). */
  outcomeCount: number;
  /** Enabled email destinations, including the one every endpoint starts with. */
  emailDestinationCount: number;
  /** Enabled webhook, Slack and Google Sheets destinations. */
  integrationCount: number;
  /** False on a self-hosted install with no mail key: email cannot send. */
  mailConfigured: boolean;
};

/** What only this browser knows. */
export type SetupLocalState = {
  seenInbox: boolean;
};

export type SetupStepId = "endpoint" | "install" | "test" | "inbox" | "notify" | "connect";

export type SetupStep = {
  id: SetupStepId;
  done: boolean;
  /** Optional steps do not count toward "set up". */
  optional: boolean;
};

export type SetupProgress = {
  steps: SetupStep[];
  /** Required steps done, out of `requiredTotal`. */
  requiredDone: number;
  requiredTotal: number;
  complete: boolean;
  /** The first required step not done yet, for the "start here" emphasis. */
  nextStepId: SetupStepId | null;
  /** Dismissing is offered only once a submission has arrived. */
  canDismiss: boolean;
};

export function setupProgress(facts: SetupFacts, local: SetupLocalState): SetupProgress {
  const hasSubmission = facts.submissionCount > 0;

  const steps: SetupStep[] = [
    { id: "endpoint", done: facts.endpointCount > 0, optional: false },
    {
      id: "install",
      done: facts.hostedFormCount > 0 || facts.webSubmissionCount > 0,
      optional: false,
    },
    { id: "test", done: hasSubmission, optional: false },
    {
      id: "inbox",
      done: hasSubmission && (local.seenInbox || facts.outcomeCount > 0),
      optional: false,
    },
    {
      id: "notify",
      done: facts.emailDestinationCount > 0 && facts.mailConfigured,
      optional: false,
    },
    { id: "connect", done: facts.integrationCount > 0, optional: true },
  ];

  const required = steps.filter((step) => !step.optional);
  const requiredDone = required.filter((step) => step.done).length;

  return {
    steps,
    requiredDone,
    requiredTotal: required.length,
    complete: requiredDone === required.length,
    nextStepId: required.find((step) => !step.done)?.id ?? null,
    canDismiss: hasSubmission,
  };
}

/** The browser-local keys, one per workspace so two workspaces do not share a dismissal. */
export function setupStorageKeys(slug: string) {
  return {
    dismissed: `endpointforms.setup.${slug}.dismissed`,
    seenInbox: `endpointforms.setup.${slug}.seen-inbox`,
  };
}
