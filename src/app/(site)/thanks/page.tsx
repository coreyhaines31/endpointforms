import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/container";
import { PageHeader } from "@/components/page-header";

/**
 * Where a form submission lands when the form names no thank-you page
 * (`defaultThanksUrl` in `src/lib/ingest/respond.ts`).
 *
 * The visitor reading this filled in somebody else's form, so it thanks them
 * for that and nothing more. It used to confirm a place on our own waitlist,
 * which a customer's lead had never asked for (#156).
 */
export const metadata: Metadata = {
  title: "Thanks — your response was sent",
  description: "Your form response was received.",
  // Confirmation pages have no business in an index. docs/05 §5, rule 6.
  robots: { index: false, follow: false },
};

export default function ThanksPage() {
  return (
    <main className="flex flex-1 flex-col pb-[clamp(4rem,9vw,7rem)]">
      <PageHeader
        eyebrow="Received"
        title="Thanks. Your response was sent."
        lead={
          <>
            The form you filled in has your answers. If it asked for a reply, it will come from
            the people who run that form, not from us.
          </>
        }
      />

      <Container className="mt-[clamp(3rem,6vw,4.5rem)]">
        <div className="max-w-[68ch]">
          <p className="text-sm text-muted-foreground">
            That form runs on Endpoint Forms, which delivered your response to its owner.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border-control px-4 text-base font-medium text-foreground transition-colors hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            About Endpoint Forms
          </Link>
        </div>
      </Container>
    </main>
  );
}
