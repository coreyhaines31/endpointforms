"use server";

import OAuth2Server from "@node-oauth/oauth2-server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { formError, formSuccess, type FormState } from "@/actions/form-state";
import { requireOwner } from "@/actions/guards";
import { currentUser } from "@/lib/auth/session";
import { consentCookieName, connectorResource, OAuthProblem, oauthOrigin } from "@/lib/oauth/config";
import { approveAuthorization, denyAuthorization, revokeOAuthGrant } from "@/lib/oauth/grants";
import { createOAuthServer } from "@/lib/oauth/model";

async function browserRequest(formData: FormData) {
  if ((await headers()).get("origin") !== oauthOrigin()) throw new OAuthProblem("access_denied", "Reload this page before trying again.", 403);
  const id = z.uuid().safeParse(formData.get("requestId"));
  if (!id.success) throw new OAuthProblem("invalid_request", "Start a new connection from your AI app.");
  const secret = (await cookies()).get(consentCookieName(id.data))?.value;
  if (!secret) throw new OAuthProblem("invalid_request", "This connection request has expired. Start again from your AI app.");
  return { id: id.data, secret };
}

async function clearRequestCookie(id: string) {
  (await cookies()).set(consentCookieName(id), "", { httpOnly: true, path: "/", sameSite: "lax", maxAge: 0, secure: oauthOrigin().startsWith("https:") });
}

export async function connectOAuthAction(_previous: FormState, formData: FormData): Promise<FormState> {
  let approved: Awaited<ReturnType<typeof approveAuthorization>> | undefined;
  let destination = "";
  let requestId = "";
  try {
    const request = await browserRequest(formData);
    requestId = request.id;
    const user = await currentUser();
    if (!user) return formError("Sign in before connecting this app.");
    approved = await approveAuthorization(request.id, request.secret, user.id, {
      workspace: String(formData.get("workspace") ?? "") || undefined,
      companyName: String(formData.get("companyName") ?? "") || undefined,
    });
    const { parameters, grant } = approved;
    const code = await createOAuthServer(connectorResource(), parameters.client_id).authorize(
      new OAuth2Server.Request({ method: "GET", headers: {}, query: parameters }), new OAuth2Server.Response(),
      { authenticateHandler: { handle: async () => ({ grantId: grant.id }) } },
    );
    const target = new URL(parameters.redirect_uri);
    target.searchParams.set("code", code.authorizationCode);
    if (parameters.state !== undefined) target.searchParams.set("state", parameters.state);
    target.searchParams.set("iss", oauthOrigin());
    destination = target.href;
  } catch (error) {
    if (approved) await revokeOAuthGrant(approved.grant.workspaceId, approved.grant.id).catch(() => {});
    return formError(error instanceof OAuthProblem ? error.message : "The connection could not be completed. Start again from your AI app.");
  }
  await clearRequestCookie(requestId);
  redirect(destination);
}

export async function cancelOAuthAction(formData: FormData): Promise<void> {
  let destination = "";
  let id = "";
  try {
    const request = await browserRequest(formData);
    id = request.id;
    const parameters = await denyAuthorization(request.id, request.secret);
    const target = new URL(parameters.redirect_uri);
    target.searchParams.set("error", "access_denied");
    if (parameters.state !== undefined) target.searchParams.set("state", parameters.state);
    target.searchParams.set("iss", oauthOrigin());
    destination = target.href;
  } catch {
    redirect("/connect/expired");
  }
  await clearRequestCookie(id);
  redirect(destination);
}

export async function revokeOAuthAction(_previous: FormState, formData: FormData): Promise<FormState> {
  if ((await headers()).get("origin") !== oauthOrigin()) return formError("Reload this page before trying again.");
  const slug = String(formData.get("slug") ?? "");
  const access = await requireOwner(slug);
  if ("error" in access) return access.error;
  const revoked = await revokeOAuthGrant(access.workspace.id, String(formData.get("grantId") ?? ""));
  if (!revoked) return formError("That connection is not in this workspace.");
  revalidatePath(`/app/${access.workspace.slug}/settings`);
  return formSuccess("Disconnected. This app's tokens for this connection no longer work.");
}
