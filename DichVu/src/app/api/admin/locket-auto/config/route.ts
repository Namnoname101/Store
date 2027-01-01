import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/admin-auth";
import { LocketAutoService, SaveConfigData } from "@/services/locket-auto/locket-auto.service";
import { LocketAutoWorker } from "@/services/locket-auto/locket-auto.worker";
import { LocketPartnerClient } from "@/services/locket-auto/locket-partner.client";
import { isMaskedSecretPlaceholder, maskSecretValue } from "@/lib/url-safety";

export const dynamic = "force-dynamic";

function maskLocketConfig(config: any) {
  if (!config) return null;
  return {
    ...config,
    sessionCookie: maskSecretValue(config.sessionCookie),
    csrfToken: config.csrfToken ? maskSecretValue(config.csrfToken) : "",
    hasSessionCookie: Boolean(config.sessionCookie),
    hasCsrfToken: Boolean(config.csrfToken),
  };
}

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized: Vui lòng đăng nhập quyền quản trị" },
        { status: 401 }
      );
    }

    const config = await LocketAutoService.getConfig();
    const worker = LocketAutoWorker.getInstance();

    if (config?.isActive && !worker.isRunning()) {
      worker.start().catch((err) => {
        console.error("[LocketAutoWorker] Background auto-start failed:", err);
      });
    }

    return NextResponse.json({
      ok: true,
      config: maskLocketConfig(config),
      workerStatus: worker.getStatus(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Lỗi lấy cấu hình Locket Auto" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized: Vui lòng đăng nhập quyền quản trị" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const savePayload: SaveConfigData = {};

    if (body.goldPassUrl !== undefined) {
      savePayload.goldPassUrl = body.goldPassUrl;
      if (body.goldPassUrl && body.goldPassUrl.trim() !== "") {
        try {
          const parsed = LocketPartnerClient.parseUrl(body.goldPassUrl);
          savePayload.passId = parsed.passId;
          savePayload.linkVersion = parsed.linkVersion;
          savePayload.signature = parsed.signature;
        } catch (parseErr: any) {
          return NextResponse.json(
            { ok: false, error: parseErr?.message || "URL GoldPass không hợp lệ" },
            { status: 400 }
          );
        }
      }
    }

    if (body.passId !== undefined) savePayload.passId = body.passId;
    if (body.linkVersion !== undefined) savePayload.linkVersion = body.linkVersion;
    if (body.signature !== undefined) savePayload.signature = body.signature;
    // Only overwrite stored sessionCookie/csrfToken when caller submits real unmasked value
    if (body.sessionCookie !== undefined && !isMaskedSecretPlaceholder(body.sessionCookie)) {
      savePayload.sessionCookie = body.sessionCookie;
    }
    if (body.csrfToken !== undefined) {
      if (body.csrfToken === "") {
        savePayload.csrfToken = "";
      } else if (!isMaskedSecretPlaceholder(body.csrfToken)) {
        savePayload.csrfToken = body.csrfToken;
      }
    }
    if (body.targetUsername !== undefined) savePayload.targetUsername = body.targetUsername;
    if (body.isActive !== undefined) savePayload.isActive = Boolean(body.isActive);
    if (body.intervalSeconds !== undefined) {
      const parsedInterval = Number(body.intervalSeconds);
      if (!Number.isFinite(parsedInterval)) {
        return NextResponse.json(
          { ok: false, error: "intervalSeconds phải là số hợp lệ." },
          { status: 400 }
        );
      }
      savePayload.intervalSeconds = Math.max(15, Math.min(86400, Math.round(parsedInterval)));
    }

    const saved = await LocketAutoService.saveConfig(savePayload);
    const worker = LocketAutoWorker.getInstance();

    if (saved.isActive) {
      await worker.start({ forceRestart: body.intervalSeconds !== undefined });
    } else {
      worker.stop();
    }

    return NextResponse.json({
      ok: true,
      config: maskLocketConfig(saved),
      workerStatus: worker.getStatus(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Lỗi lưu cấu hình Locket Auto" },
      { status: 500 }
    );
  }
}
