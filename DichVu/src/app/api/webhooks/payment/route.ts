export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import crypto from "crypto";
import {
  handleIncomingTransaction,
  normalizeTransactionPayload,
} from "@/services/payment.service";

function timingSafeEqualStr(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyPayOsSignature(data: any, signature: string, checksumKey: string): boolean {
  if (!data || typeof data !== "object" || !signature || !checksumKey) return false;
  try {
    const sortedKeys = Object.keys(data).sort();
    const signData = sortedKeys
      .map((key) => {
        const val = data[key];
        const strVal =
          val === null || val === undefined
            ? ""
            : typeof val === "object"
              ? JSON.stringify(val)
              : String(val);
        return `${key}=${strVal}`;
      })
      .join("&");
    const calculatedSignature = crypto
      .createHmac("sha256", checksumKey)
      .update(signData)
      .digest("hex");
    return timingSafeEqualStr(calculatedSignature.toLowerCase(), signature.toLowerCase());
  } catch {
    return false;
  }
}

export async function GET() {
  return NextResponse.json(
    { success: true, message: "Payment webhook endpoint is active" },
    { status: 200 }
  );
}

export async function POST(request: Request) {
  let body: any;
  const contentType = request.headers.get("content-type") || "";

  try {
    if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const formData = await request.formData();
      body = Object.fromEntries(formData.entries());
    } else {
      body = await request.json();
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  // 2. Authentication Check (SePay Apikey / Header Secret / PayOS HMAC Checksum)
  const webhookSecret =
    process.env.PAYMENT_WEBHOOK_SECRET ||
    process.env.SEPAY_WEBHOOK_SECRET ||
    process.env.PAYOS_CHECKSUM_KEY;
  const isSecretConfigured = Boolean(
    webhookSecret &&
      webhookSecret.trim() !== "" &&
      webhookSecret !== "secret_token_here" &&
      webhookSecret !== "your_secret_token_here"
  );

  const isStrictProd =
    process.env.NODE_ENV === "production" && process.env.VITEST !== "true";

  // Fail closed in production when webhook secret is missing or placeholder
  if (isStrictProd && !isSecretConfigured) {
    console.error(
      "[CRITICAL] PAYMENT_WEBHOOK_SECRET / SEPAY_WEBHOOK_SECRET is not configured. Rejecting webhook."
    );
    return NextResponse.json(
      { error: "Webhook authentication is not configured" },
      { status: 503 }
    );
  }

  if (isSecretConfigured && webhookSecret) {
    let isAuthenticated = false;

    const url = new URL(request.url);
    const headerSecret =
      request.headers.get("x-webhook-secret") ||
      request.headers.get("x-api-key");
    const authHeader = request.headers.get("authorization");
    let authSecret: string | null = null;

    if (authHeader) {
      if (authHeader.startsWith("Bearer ")) {
        authSecret = authHeader.slice(7).trim();
      } else if (authHeader.startsWith("Apikey ")) {
        authSecret = authHeader.slice(7).trim();
      } else {
        authSecret = authHeader.trim();
      }
    }

    // Disallow query-string secrets in production to prevent log leakage
    const querySecret = isStrictProd
      ? null
      : url.searchParams.get("token") || url.searchParams.get("secret");
    const providedSecret = headerSecret || authSecret || querySecret;

    if (providedSecret && timingSafeEqualStr(providedSecret, webhookSecret)) {
      isAuthenticated = true;
    }

    // PayOS HMAC-SHA256 signature verification
    if (!isAuthenticated && body && typeof body === "object" && body.signature && body.data) {
      const payosKey = process.env.PAYOS_CHECKSUM_KEY || webhookSecret;
      if (verifyPayOsSignature(body.data, body.signature, payosKey)) {
        isAuthenticated = true;
      }
    }

    if (!isAuthenticated) {
      return NextResponse.json(
        { error: "Unauthorized: Invalid webhook secret or signature" },
        { status: 401 }
      );
    }
  }

  // 3. Sanitize logging
  const safeLog =
    body && typeof body === "object"
      ? {
          transactionId:
            body.transactionId || body.id || body.trans_id || "[MASKED]",
          amount: body.amount ?? body.transferAmount,
          transferType: body.transferType,
          content:
            typeof body.content === "string"
              ? body.content.slice(0, 120)
              : undefined,
          bankCode: body.bankCode || body.gateway,
        }
      : { raw: "[MASKED]" };
  console.log("[Webhook Received]:", JSON.stringify(safeLog));

  // Ignore outgoing SePay bank transfers immediately with HTTP 200
  if (
    body &&
    typeof body === "object" &&
    typeof body.transferType === "string" &&
    body.transferType.trim().toLowerCase() !== "in"
  ) {
    return NextResponse.json(
      {
        success: true,
        ignored: true,
        message: `Ignored non-incoming transferType (${body.transferType})`,
      },
      { status: 200 }
    );
  }

  const normalized = normalizeTransactionPayload(body);

  if (!normalized) {
    return NextResponse.json(
      {
        error: "Invalid webhook payload: could not extract transactionId and positive amount",
      },
      { status: 400 }
    );
  }

  try {
    const result = await handleIncomingTransaction(normalized);

    if (result.ignored) {
      return NextResponse.json(result, { status: 200 });
    }

    if (result.isDuplicate) {
      return NextResponse.json(
        {
          success: true,
          isDuplicate: true,
          message: result.message || "Transaction already processed",
          orderCode: result.orderCode,
          depositCode: result.depositCode,
        },
        { status: 200 }
      );
    }

    if (result.success) {
      return NextResponse.json(
        {
          success: true,
          orderCode: result.orderCode,
          depositCode: result.depositCode,
          status: result.status,
          reconciliationStatus: result.reconciliationStatus,
          message: result.message,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        processed: false,
        orderCode: result.orderCode,
        depositCode: result.depositCode,
        reconciliationStatus: result.reconciliationStatus,
        error: result.error,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("[Webhook Processing Error]:", error);
    return NextResponse.json(
      { error: "Internal server error processing webhook" },
      { status: 500 }
    );
  }
}
