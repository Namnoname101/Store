import { NextRequest } from "next/server";
import { handleSafeApiProxy } from "@/lib/proxy-handler";

export const dynamic = "force-dynamic";

const V1_OPTIONS = {
  upstreamOrigin: process.env.MODELAPI_BASE_URL || "https://modelapi.vn",
  upstreamPrefix: "/v1",
  allowedPathPrefixes: [
    "chat/completions",
    "completions",
    "responses",
    "messages",
    "models",
    "embeddings",
    "images/generations",
    "audio/transcriptions",
    "audio/speech",
    "moderations",
  ],
  rateLimitPrefix: "proxy-v1",
  rateLimitPerMinute: 120,
};

async function handler(
  req: NextRequest,
  context: { params: { path: string[] } }
) {
  return handleSafeApiProxy(req, context.params?.path || [], V1_OPTIONS);
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const DELETE = handler;
