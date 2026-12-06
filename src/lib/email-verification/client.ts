import type { EmailVerificationStatus } from "./types.ts";

const API_URL = "https://api.truelist.io/api/v1/verify_inline";
const MAX_RESPONSE_BYTES = 16_384;
const EMAIL = /^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/;

export type VerificationResult = {
  status: Exclude<EmailVerificationStatus, "pending">;
  reason: string;
};

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function emailToVerify(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

export function classifyTruelist(body: unknown, email: string): VerificationResult {
  const invalid = { status: "unknown", reason: "invalid_response" } as const;
  if (!record(body) || !Array.isArray(body.emails) || body.emails.length !== 1) return invalid;
  const item: unknown = body.emails[0];
  if (!record(item) || typeof item.address !== "string" || item.address.toLowerCase() !== email.toLowerCase()) return invalid;
  const state = item.email_state;
  const sub = item.email_sub_state;
  if (typeof state !== "string" || typeof sub !== "string") return invalid;
  if (!["ok", "email_invalid", "risky", "unknown", "accept_all"].includes(state)) return invalid;
  if (state === "email_invalid") return { status: "invalid", reason: "verified" };
  if (state === "unknown") return { status: "unknown", reason: "provider_unknown" };
  if (item.is_disposable === true || sub === "is_disposable") return { status: "disposable", reason: "disposable" };
  if (state === "risky" || state === "accept_all" || item.is_role === true || item.is_accept_all === true || sub === "is_role" || sub === "accept_all") {
    return { status: "risky", reason: "role_or_catch_all" };
  }
  return state === "ok" && sub === "email_ok" ? { status: "valid", reason: "verified" } : invalid;
}

export async function verifyEmail(
  value: unknown,
  apiKey: string,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<VerificationResult> {
  const email = emailToVerify(value);
  if (!email) return { status: "unknown", reason: "missing_email" };
  if (!apiKey || /[\r\n]/.test(apiKey)) return { status: "unknown", reason: "unavailable" };
  try {
    const response = await (options.fetchImpl ?? fetch)(API_URL, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 5_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return { status: "unknown", reason: "unavailable" };
    }
    if (Number(response.headers.get("content-length")) > MAX_RESPONSE_BYTES) {
      await response.body?.cancel();
      return { status: "unknown", reason: "invalid_response" };
    }
    const reader = response.body?.getReader();
    if (!reader) return { status: "unknown", reason: "invalid_response" };
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        bytes += chunk.byteLength;
        if (bytes > MAX_RESPONSE_BYTES) {
          await reader.cancel();
          return { status: "unknown", reason: "invalid_response" };
        }
        chunks.push(chunk);
      }
    } finally {
      reader.releaseLock();
    }
    const data = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
    return classifyTruelist(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data)), email);
  } catch {
    return { status: "unknown", reason: "unavailable" };
  }
}
