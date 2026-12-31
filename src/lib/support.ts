/**
 * Where the /support contact form posts.
 *
 * The form is an ordinary Endpoint Forms form: it posts to an endpoint in our
 * own workspace, so support requests land in an inbox and reach whoever that
 * endpoint notifies. Which endpoint is a deployment setting, not code, because
 * the endpoint is created in production by a person and its address is not
 * known to the repository:
 *
 *   NEXT_PUBLIC_SUPPORT_FORM_ACTION=https://<workspace>.endpointforms.app/e/<endpoint-id>
 *
 * Unset or malformed means there is no form at all. The page then sends people
 * to GitHub issues instead, which is better than a form that posts nowhere and
 * still says "sent".
 *
 * Read as a literal `process.env.NEXT_PUBLIC_*` member expression, which is
 * what Next inlines at build time.
 */

/** The submission endpoint's path shape, matching the ingest route's own id check. */
const ENDPOINT_PATH = /^\/e\/[A-Za-z0-9_-]{1,64}$/;

/**
 * The configured action if it is an endpoint address we can post a browser
 * form to, or null.
 *
 * https only, except plain http on localhost for local development. The path
 * must be exactly `/e/<id>`: a hosted form page (`/f/<id>`) or a typo would
 * render a form that cannot submit, which is the one outcome this guards.
 */
export function supportFormAction(raw: string | undefined | null): string | null {
  const value = (raw ?? "").trim();
  if (value === "") return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
  if (url.username || url.password) return null;
  if (!ENDPOINT_PATH.test(url.pathname)) return null;

  return `${url.origin}${url.pathname}`;
}

/** The topics a support request can be filed under. Sent as the `topic` field. */
export const SUPPORT_TOPICS = [
  "Setting up a form",
  "Submissions are not arriving",
  "Notifications or destinations",
  "Spam",
  "My account",
  "Something else",
] as const;

/**
 * Declared after the function and the pattern it uses: a `const` read before
 * its declaration throws, and this one runs at module load.
 */
export const SUPPORT_FORM_ACTION = supportFormAction(process.env.NEXT_PUBLIC_SUPPORT_FORM_ACTION);
