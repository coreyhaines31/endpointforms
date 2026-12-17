import { handleOAuthRegistration, oauthPreflight } from "@/lib/oauth/http";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request) { return handleOAuthRegistration(request); }
export async function OPTIONS() { return oauthPreflight(); }
