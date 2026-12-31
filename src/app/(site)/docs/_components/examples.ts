import { embedSnippets, formPageUrl } from "@/lib/embed/snippets";

/**
 * The example workspace every guide uses, so the addresses in one guide match
 * the addresses in the next. Real ones are on each endpoint's page in the app.
 */
export const EXAMPLE_ORIGIN = "https://acme.endpointforms.app";
export const EXAMPLE_ENDPOINT_ID = "abc123def456";
export const EXAMPLE_ENDPOINT_URL = `${EXAMPLE_ORIGIN}/e/${EXAMPLE_ENDPOINT_ID}`;
export const EXAMPLE_FORM_URL = formPageUrl(EXAMPLE_ORIGIN, EXAMPLE_ENDPOINT_ID);

/**
 * The embed snippets exactly as the app hands them out, built by the same
 * function, so the docs cannot drift from what the builder's "Put it on your
 * site" panel shows.
 */
export function exampleSnippet(id: "link" | "iframe" | "inline" | "popup") {
  const snippet = embedSnippets(EXAMPLE_ORIGIN, EXAMPLE_ENDPOINT_ID).find((entry) => entry.id === id);
  if (!snippet) throw new Error(`No embed snippet "${id}"`);
  return snippet;
}

/** The form the endpoint page offers, with the example address. */
export const EXAMPLE_HTML_FORM = [
  `<form action="${EXAMPLE_ENDPOINT_URL}" method="POST">`,
  `  <input type="email" name="email" required>`,
  `  <textarea name="message"></textarea>`,
  `  <button type="submit">Send</button>`,
  `</form>`,
].join("\n");
