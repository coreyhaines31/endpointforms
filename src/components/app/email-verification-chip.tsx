import { CircleCheck, CircleHelp, CircleX, Clock, TriangleAlert } from "lucide-react";
import type { EmailVerification } from "@/lib/email-verification/types";

export function EmailVerificationChip({ assessment }: { assessment?: EmailVerification | null }) {
  if (!assessment) return null;
  const Icon = assessment.status === "valid" ? CircleCheck : assessment.status === "invalid" ? CircleX : assessment.status === "pending" ? Clock : assessment.status === "unknown" ? CircleHelp : TriangleAlert;
  const style = assessment.deliveryHeld ? "border-destructive/30 bg-destructive-surface text-destructive" : "border-border text-muted-foreground";
  return <span className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-label uppercase ${style}`}><Icon className="size-3 shrink-0" aria-hidden="true" />Email: {assessment.status}{assessment.deliveryHeld ? " · destinations held" : ""}</span>;
}
