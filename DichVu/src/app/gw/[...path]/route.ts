import { NextRequest } from "next/server";
import { handleSafeApiProxy } from "@/lib/proxy-handler";

export const dynamic = "force-dynamic";

const GW_OPTIONS = {
  upstreamOrigin: process.env.CLAUDE_GW_BASE_URL || "https://1gw.gwai.cloud",
  upstreamPrefix: "",
  allowedPathPrefixes: [
    "v1/messages",
    "v1/models",
    "v1/chat/completions",
    "v1/completions",
    "v1/responses",
    "messages",
    "models",
    "chat/completions",
  ],
  rateLimitPrefix: "proxy-gw",
  rateLimitPerMinute: 120,
};

async function handler(
  req: NextRequest,
  context: { params: { path: string[] } }
) {
  return handleSafeApiProxy(req, context.params?.path || [], GW_OPTIONS);
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const DELETE = handler;
