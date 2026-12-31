import { EmptyState, Panel, PanelBody, PanelHeader } from "@/components/app/panel";
import { PLAIN_TERMS } from "@/lib/plain-terms";
import { DataTable, Td, Th } from "@/components/app/table";
import type { OriginReason } from "@/lib/workspaces/types";

/**
 * Why the stamp says what it says.
 *
 * The threshold entry is pulled out of the list and used as the summary, because
 * it holds the arithmetic — the score and the bar it was compared against — and
 * a reader who disagrees with the verdict needs both before the individual
 * signals mean anything.
 */
export function OriginPanel({
  origin,
  reasons,
}: {
  origin: "human" | "agent" | "unverified";
  reasons: OriginReason[];
}) {
  const threshold = reasons.find((reason) => reason.code === "threshold");
  const signals = reasons.filter((reason) => reason.code !== "threshold");

  return (
    <Panel className="mt-6">
      <PanelHeader
        title={
          origin === "human"
            ? "Why this is stamped Human"
            : origin === "agent"
              ? "Why this is stamped Agent"
              : "Why this is Unverified"
        }
        subtitle={`Origin. ${PLAIN_TERMS.origin.long}`}
        description="The stamp is an observation about which door was used and how coherently, not a risk score. Here is everything it was made of."
      />

      {threshold ? (
        <PanelBody className="border-b border-border">
          <p className="max-w-[68ch] text-base text-foreground">{threshold.note}</p>
          <p className="mt-2 font-mono text-sm text-muted-foreground">{threshold.observed}</p>
        </PanelBody>
      ) : null}

      {signals.length === 0 ? (
        <EmptyState title="No signals were recorded for this submission.">
          It arrived before these checks were recorded, or through a route that
          is not checked. The stamp above is what it carries.
        </EmptyState>
      ) : (
        <DataTable
          caption="Every signal behind the Origin stamp: what was observed, which way it pointed, and how much weight it carried."
          scrollLabel="Origin signals"
          tableClassName="min-w-[46rem]"
        >
          <thead>
            <tr>
              <Th>Signal</Th>
              <Th>Observed</Th>
              <Th>Points to</Th>
              <Th numeric>Weight</Th>
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>td]:border-b-0">
            {signals.map((reason, index) => (
              <tr key={`${reason.code}-${index}`}>
                <Td className="align-top font-mono">{reason.code}</Td>
                <Td className="align-top">
                  <span className="font-mono">{reason.observed}</span>
                  <span className="mt-1 block max-w-[52ch] text-sm text-muted-foreground">
                    {reason.note}
                  </span>
                </Td>
                <Td dim className="align-top whitespace-nowrap">
                  {reason.direction === "browser"
                    ? "a browser"
                    : reason.direction === "software"
                      ? "software"
                      : "neither way"}
                </Td>
                <Td numeric className="align-top">
                  {reason.weight > 0 ? `+${reason.weight}` : reason.weight}
                </Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </Panel>
  );
}
