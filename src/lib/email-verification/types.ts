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

export function publicEmailVerification(value: unknown): EmailVerification | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const state = value as EmailVerificationState;
  if (!["pending", "valid", "risky", "invalid", "disposable", "unknown"].includes(state.status) || typeof state.fieldKey !== "string") return null;
  return {
    provider: "truelist",
    status: state.status,
    fieldKey: state.fieldKey,
    checkedAt: state.checkedAt,
    reason: ["awaiting_check", "verified", "disposable", "role_or_catch_all", "provider_unknown", "unavailable", "invalid_response", "missing_email", "settings_changed"].includes(state.reason) ? state.reason : "invalid_response",
    deliveryHeld: state.status === "invalid" && state.deliveryHeld === true,
  };
}
