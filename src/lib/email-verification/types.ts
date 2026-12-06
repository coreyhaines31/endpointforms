export type EmailVerificationStatus = "pending" | "valid" | "risky" | "invalid" | "disposable" | "unknown";

export type EmailVerification = {
  provider: "truelist";
  status: EmailVerificationStatus;
  fieldKey: string;
  checkedAt: string | null;
  reason: string;
  deliveryHeld: boolean;
};

export type EmailVerificationState = EmailVerification & {
  policyRevision: number;
  blockInvalid: boolean;
  dispatched: boolean;
  leaseId?: string;
  leaseUntil?: string;
};

export type EmailVerificationSettings = {
  enabled: boolean;
  fieldKey: string;
  blockInvalid: boolean;
  hasApiKey: boolean;
};

export function publicEmailVerification(state: EmailVerificationState | null | undefined): EmailVerification | null {
  if (!state) return null;
  return {
    provider: "truelist",
    status: state.status,
    fieldKey: state.fieldKey,
    checkedAt: state.checkedAt,
    reason: state.reason,
    deliveryHeld: state.deliveryHeld,
  };
}
