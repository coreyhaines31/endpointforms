import type { SpamState } from "./types.ts";

/**
 * Whether a submission currently counts as spam.
 *
 * True for a score over the bar (`flagged`) and for a person's "this is spam"
 * (`confirmed_spam`). False for `clear` and for `not_spam`, which is a person
 * overruling the score: once someone has said a lead is real, nothing in the
 * product goes on calling it spam.
 *
 * One function, because three places ask the same question and must agree:
 * the inbox badge, the `[Spam]` marker on a notification's subject, and the
 * `spam_flagged` export column. A lead marked spam on screen and delivered as
 * clean, or the other way round, is the kind of disagreement nobody trusts.
 */
export function isSpam(state: SpamState): boolean {
  return state === "flagged" || state === "confirmed_spam";
}

/**
 * The inbox's spam filter: everything, everything except spam, or only spam.
 *
 * Expressed as spam states so the inbox, its export link and the API all
 * filter through the same `spam` list in `SubmissionFilters`.
 */
export const SPAM_VIEWS = {
  hide: ["clear", "not_spam"],
  only: ["flagged", "confirmed_spam"],
} as const satisfies Record<string, readonly SpamState[]>;

export type SpamView = keyof typeof SPAM_VIEWS;

/** Which view a list of states is, or null when it is not exactly one of them. */
export function spamViewOf(states: readonly SpamState[] | undefined): SpamView | null {
  if (!states || states.length === 0) return null;
  for (const view of Object.keys(SPAM_VIEWS) as SpamView[]) {
    const wanted: readonly SpamState[] = SPAM_VIEWS[view];
    if (wanted.length === states.length && wanted.every((state) => states.includes(state))) {
      return view;
    }
  }
  return null;
}
