import { handleConnectorRequest } from "@/lib/oauth/connector";
import { handleAccountMcpPreflight, handleAccountMcpUnsupportedMethod } from "@/lib/account/mcp";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request) { return handleConnectorRequest(request); }
export async function OPTIONS(request: Request) { return handleAccountMcpPreflight(request); }
export async function GET(request: Request) { return handleAccountMcpUnsupportedMethod(request); }
