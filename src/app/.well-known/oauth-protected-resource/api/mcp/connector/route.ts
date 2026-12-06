import { oauthJson, oauthPreflight, resourceMetadata } from "@/lib/oauth/http";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() { return oauthJson(resourceMetadata()); }
export async function OPTIONS() { return oauthPreflight(); }
