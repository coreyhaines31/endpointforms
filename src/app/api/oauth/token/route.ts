import { handleOAuthToken, oauthPreflight } from "@/lib/oauth/http";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request) { return handleOAuthToken(request); }
export async function OPTIONS() { return oauthPreflight(); }
