// Kept out of the "use server" modules: those files may only export async
// functions, so the state shape their `useActionState` callers need lives here.

export type FormState = {
  status: "idle" | "success" | "error";
  message: string;
};

export const idleFormState: FormState = { status: "idle", message: "" };

/**
 * An invitation's state carries the link itself.
 *
 * There is no mail transport yet (#41), and a screen that says "invitation sent"
 * when nothing was sent is the exact dishonesty this product is named against.
 * So the inviter is handed the link to pass on. It is shown once — only the
 * hash is stored — which the UI has to say out loud.
 */
export type InviteState = FormState & { inviteUrl?: string };

export const idleInviteState: InviteState = { status: "idle", message: "" };

/**
 * A created outcome key carries the key itself (#57).
 *
 * The same shape as `InviteState` and for the same reason: only a SHA-256 of
 * the secret is stored, so this is the one and only moment the plaintext
 * exists. A screen that implied it could be fetched again would be describing a
 * database that does not exist.
 */
export type VerdictKeyState = FormState & { apiKey?: string };

export const idleVerdictKeyState: VerdictKeyState = { status: "idle", message: "" };

/** A code sign-in carries the address forward, so step two knows where the code went. */
export type EmailCodeState = FormState & { email?: string };

export const idleEmailCodeState: EmailCodeState = { status: "idle", message: "" };

export function formError(message: string): FormState {
  return { status: "error", message };
}

export function formSuccess(message: string): FormState {
  return { status: "success", message };
}

/** A placeholder origin for `safeNextPath` to resolve against. Never fetched. */
const NEXT_PATH_BASE = "https://app.invalid";

/**
 * Where to send someone after signing in.
 *
 * Only same-site absolute paths. A `next` parameter that anyone can set is an
 * open redirect the moment it is allowed to name a host, and a sign-in page is
 * the most credible place in the product from which to bounce someone at a
 * phishing page. `//evil.example` is a protocol-relative URL, which is why the
 * second character is checked too.
 *
 * The prefix checks alone are not enough. The URL parser strips tabs and
 * newlines and reads a backslash as a slash, so `/\t/evil.example` passes a
 * string check and still resolves to `https://evil.example/`. So control
 * characters and backslashes are refused, raw or percent-encoded, and the
 * value is then parsed against a placeholder origin and kept only if it stays
 * on that origin with a path that is not itself protocol-relative (#154).
 */
export function safeNextPath(value: unknown, fallback = "/app"): string {
  const next = typeof value === "string" ? value : "";
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(next);
  } catch {
    return fallback;
  }
  for (const candidate of [next, decoded]) {
    if (/[\u0000-\u001F\u007F\\]/.test(candidate) || candidate.startsWith("//")) return fallback;
  }

  try {
    const parsed = new URL(next, NEXT_PATH_BASE);
    if (parsed.origin !== NEXT_PATH_BASE || parsed.pathname.startsWith("//")) return fallback;
  } catch {
    return fallback;
  }
  return next;
}
