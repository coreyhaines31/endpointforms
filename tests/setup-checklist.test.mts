/**
 * The first-run setup checklist (src/lib/workspaces/setup-checklist.ts).
 *
 * Each step is read from data the workspace already holds, so the cases that
 * matter are the ones where two facts look alike and mean different things: a
 * curl test is a submission but not a form on a site, an inbox opened before
 * anything arrived has not shown anyone a lead, and an email destination on an
 * installation that cannot send mail notifies nobody.
 */

import {
  setupProgress,
  setupStorageKeys,
  type SetupFacts,
  type SetupStepId,
} from "../src/lib/workspaces/setup-checklist.ts";

let pass = 0;
let fail = 0;

function t(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass += 1;
  else fail += 1;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) console.log(`        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`);
}

/** A workspace the moment it is created: no endpoint, nothing else. */
const empty: SetupFacts = {
  endpointCount: 0,
  firstEndpointPublicId: null,
  hostedFormCount: 0,
  firstHostedFormPublicId: null,
  submissionCount: 0,
  webSubmissionCount: 0,
  outcomeCount: 0,
  emailDestinationCount: 0,
  integrationCount: 0,
  mailConfigured: true,
};

/** Just created an endpoint, which comes with its email notification. */
const fresh: SetupFacts = {
  ...empty,
  endpointCount: 1,
  firstEndpointPublicId: "abc123",
  emailDestinationCount: 1,
};

const notSeen = { seenInbox: false };
const seen = { seenInbox: true };

function done(facts: SetupFacts, local = notSeen): SetupStepId[] {
  return setupProgress(facts, local)
    .steps.filter((step) => step.done)
    .map((step) => step.id);
}

console.log("\nA brand-new workspace:");
{
  const progress = setupProgress(empty, notSeen);
  t("nothing is done", done(empty), []);
  t("five required steps", progress.requiredTotal, 5);
  t("starts at creating an endpoint", progress.nextStepId, "endpoint");
  t("cannot be hidden before a submission", progress.canDismiss, false);
  t("the optional step is the last one", progress.steps.at(-1), {
    id: "connect",
    done: false,
    optional: true,
  });
}

console.log("\nAn endpoint, with the notification it is created with:");
t("endpoint and notify are done", done(fresh), ["endpoint", "notify"]);
t("next is putting the form on the site", setupProgress(fresh, notSeen).nextStepId, "install");

console.log("\nA curl test, which has no referrer:");
{
  const curl = { ...fresh, submissionCount: 1 };
  t("the test is done", done(curl).includes("test"), true);
  t("the form is not on a site yet", done(curl).includes("install"), false);
  t("can be hidden once something arrived", setupProgress(curl, notSeen).canDismiss, true);
}

console.log("\nA hosted form with nothing submitted yet:");
t(
  "putting the form on the site is done",
  done({ ...fresh, hostedFormCount: 1, firstHostedFormPublicId: "abc123" }),
  ["endpoint", "install", "notify"],
);

console.log("\nThe inbox step:");
{
  t("an inbox opened before anything arrived does not count", done(fresh, seen).includes("inbox"), false);
  const arrived = { ...fresh, submissionCount: 2, webSubmissionCount: 1 };
  t("a submission nobody has looked at", done(arrived).includes("inbox"), false);
  t("a submission seen in this browser", done(arrived, seen).includes("inbox"), true);
  t(
    "a recorded outcome counts as having looked, in any browser",
    done({ ...arrived, outcomeCount: 1 }).includes("inbox"),
    true,
  );
}

console.log("\nNotifications:");
t(
  "an email destination that cannot send notifies nobody",
  done({ ...fresh, mailConfigured: false }).includes("notify"),
  false,
);
t(
  "the default email switched off",
  done({ ...fresh, emailDestinationCount: 0 }).includes("notify"),
  false,
);

console.log("\nFinished:");
{
  const live = { ...fresh, submissionCount: 3, webSubmissionCount: 3 };
  const progress = setupProgress(live, seen);
  t("complete without the optional step", progress.complete, true);
  t("five of five", [progress.requiredDone, progress.requiredTotal], [5, 5]);
  t("no next step, even with the optional one open", progress.nextStepId, null);

  const integrationsOnly = setupProgress({ ...fresh, integrationCount: 2 }, notSeen);
  t("an integration ticks the optional step", integrationsOnly.steps.at(-1)?.done, true);
  t("and does not count toward the five", integrationsOnly.requiredDone, 2);
}

console.log("\nStorage keys:");
t(
  "one set per workspace",
  setupStorageKeys("acme").dismissed === setupStorageKeys("globex").dismissed,
  false,
);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
