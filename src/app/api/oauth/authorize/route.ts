import { handleOAuthAuthorization } from "@/lib/oauth/http";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request) { return handleOAuthAuthorization(request); }
