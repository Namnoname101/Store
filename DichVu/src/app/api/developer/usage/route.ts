import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { computeKeyFingerprint, maskApiKey, getAuthenticatedUser } from "@/lib/key-security";
import { ModelApiService } from "@/services/modelapi/modelapi.service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rate = checkRateLimit(`dev-usage:${clientIp}`, { limit: 30, windowMs: 60 * 1000 });
    if (!rate.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const authHeader = req.headers.get("authorization");
    const customHeader = req.headers.get("x-api-key");
    const isStrictProd =
      process.env.NODE_ENV === "production" && process.env.VITEST !== "true";
    const queryKey = isStrictProd ? null : req.nextUrl.searchParams.get("apiKey");

    let apiKey = (customHeader || queryKey || "").trim();
    if (!apiKey && authHeader?.startsWith("Bearer ")) {
      apiKey = authHeader.replace("Bearer ", "").trim();
    }

    if (!apiKey) {
      return NextResponse.json(
        { error: "Vui lòng cung cấp API Key qua header x-api-key hoặc Authorization: Bearer" },
        { status: 401 }
      );
    }

    const fingerprint = computeKeyFingerprint(apiKey);
    let binding = await prisma.customerApiKeyBinding.findUnique({
      where: { keyFingerprint: fingerprint },
    });

    if (!binding) {
      if (!isStrictProd && apiKey.startsWith("sk-modelapi-demo")) {
        binding = await prisma.customerApiKeyBinding.create({
          data: {
            keyFingerprint: fingerprint,
            maskedKey: maskApiKey(apiKey),
            keyName: "KhoDEE Demo Production Key",
            upstreamTokenId: 7455999,
            status: "ACTIVE",
            totalCreditUsd: 10.0,
            lastSyncedAt: new Date(),
          },
        });
      } else {
        const verifyResult = await ModelApiService.verifyCustomerKey(apiKey);
        if (!verifyResult.valid || !verifyResult.tokenId) {
          return NextResponse.json(
            { error: "API Key không thuộc hệ thống KhoDEE hoặc không hợp lệ" },
            { status: 404 }
          );
        }

        binding = await prisma.customerApiKeyBinding.create({
          data: {
            keyFingerprint: fingerprint,
            maskedKey: maskApiKey(apiKey),
            keyName: verifyResult.name || "API Key của bạn",
            upstreamTokenId: verifyResult.tokenId,
            status: "ACTIVE",
            lastSyncedAt: new Date(),
          },
        });
      }
    }

    // Strict IDOR check: unauthenticated callers CANNOT inspect user-bound keys
    const authUser = await getAuthenticatedUser(req);
    if (binding.userId && (!authUser || authUser.userId !== binding.userId)) {
      return NextResponse.json(
        { error: "Bạn không có quyền truy cập thông tin API Key này" },
        { status: authUser ? 403 : 401 }
      );
    }

    let upstreamRes: any = null;
    try {
      upstreamRes = await ModelApiService.fetchTokenUsage(apiKey);
    } catch (err) {
      console.warn("[GET /api/developer/usage] fetchTokenUsage failed:", err);
    }

    let rawData = upstreamRes?.data || {};

    if (
      rawData.total_available === undefined &&
      rawData.remain_quota === undefined &&
      rawData.quota === undefined &&
      binding.upstreamTokenId
    ) {
      try {
        const tokenJson = await ModelApiService.fetchTokenById(binding.upstreamTokenId);
        if (tokenJson?.data) rawData = tokenJson.data;
      } catch (err) {
        console.warn("[GET /api/developer/usage] Token fallback failed:", err);
      }
    }

    if (
      !isStrictProd &&
      rawData.total_available === undefined &&
      rawData.remain_quota === undefined &&
      rawData.quota === undefined &&
      apiKey.startsWith("sk-modelapi-demo")
    ) {
      rawData = {
        total_available: 3750000,
        total_used: 1250000,
        total_granted: 5000000,
      };
    }

    const quota = Number(rawData.total_available ?? rawData.remain_quota ?? rawData.quota ?? 0);
    const usedQuota = Number(rawData.total_used ?? rawData.used_quota ?? 0);
    const totalGrantedQuota = Number(rawData.total_granted ?? quota + usedQuota);

    const balanceUsd = ModelApiService.quotaToUsd(quota);
    const usedUsd = ModelApiService.quotaToUsd(usedQuota);
    const totalGrantedUsd = ModelApiService.quotaToUsd(totalGrantedQuota);
    const consumptionRate =
      totalGrantedQuota > 0 ? Number(((usedQuota / totalGrantedQuota) * 100).toFixed(1)) : 0;

    return NextResponse.json({
      success: true,
      quota,
      usedQuota,
      totalGrantedQuota,
      balanceUsd,
      usedUsd,
      totalGrantedUsd,
      consumptionRate,
      maskedKey: binding.maskedKey,
      keyName: binding.keyName || "API Key của bạn",
      status: binding.status,
      lastSyncedAt: binding.lastSyncedAt,
      isLowCredit: balanceUsd < 1.0,
    });
  } catch (err: any) {
    console.error("[GET /api/developer/usage Error]:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi truy vấn thông tin usage" },
      { status: 500 }
    );
  }
}
