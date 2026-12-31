/**
 * Plain-language subtitles for the product's named terms.
 *
 * Origin, Verdict, Yield and Hindsight are deliberate names (docs/02 §5) and
 * stay exactly as they are. Someone meeting them for the first time still needs
 * to know what each one means without opening the glossary, so every heading or
 * label that shows one of them carries a line from here.
 *
 * Kept in one place so the inbox, the endpoint screen and the demo cannot
 * describe the same term in three different ways. The meanings follow
 * docs/02-messaging.md and `src/lib/glossary.ts`; change them there first.
 *
 * `long` sits under a heading. `short` fits under a table column or a filter
 * legend, where there is room for a few words and no more.
 */
export const PLAIN_TERMS = {
  origin: {
    long: "How it arrived: from a person, from an AI agent, or unverified.",
    short: "How it arrived",
  },
  verdict: {
    long: "What happened to the lead: won, lost or disqualified.",
    short: "What happened next",
  },
  yield: {
    long: "The share of leads that became won deals, and what those deals were worth.",
    short: "Became won deals",
  },
  hindsight: {
    long: "Split tests scored on which version brought in won deals, not on which got more submissions.",
    short: "Split tests scored on deals",
    /** Under one test's own name, where "split test" is already said. */
    scored: "Scored on which version brought in won deals, not on which got more submissions.",
  },
} as const;
