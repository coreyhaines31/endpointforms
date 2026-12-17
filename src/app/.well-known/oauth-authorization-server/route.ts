import { authorizationMetadata, oauthJson, oauthPreflight } from "@/lib/oauth/http";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() { return oauthJson(authorizationMetadata()); }
export async function OPTIONS() { return oauthPreflight(); }
