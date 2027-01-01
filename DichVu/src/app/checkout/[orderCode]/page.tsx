import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { AlertCircle, ArrowLeft, Lock } from "lucide-react";
import { getOrderDetails } from "@/services/order.service";
import { SUPPORTED_BANKS } from "@/lib/vietqr";
import { getUserSession } from "@/lib/user-auth";
import { constantTimeEqualStr, requireAdminAuth } from "@/lib/admin-auth";
import CheckoutClient, { BankConfig } from "@/components/CheckoutClient";

export const dynamic = "force-dynamic";

interface CheckoutPageProps {
  params: {
    orderCode: string;
  };
  searchParams?: {
    token?: string;
  };
}

export async function generateMetadata({
  params,
}: CheckoutPageProps): Promise<Metadata> {
  const { orderCode } = await Promise.resolve(params);
  return {
    title: `Thanh toán đơn hàng #${orderCode} - KhoDEE`,
    description: `Quét mã VietQR chuyển khoản tự động cho đơn hàng #${orderCode}. Bàn giao mã kích hoạt tức thì.`,
  };
}

export default async function CheckoutPage({
  params,
  searchParams,
}: CheckoutPageProps) {
  const { orderCode } = await Promise.resolve(params);
  const resolvedSearchParams = await Promise.resolve(searchParams || {});
  const order = await getOrderDetails(orderCode);

  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive mb-4">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-bold text-foreground mb-2">
          Không tìm thấy đơn hàng
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mb-6">
          Mã đơn hàng <strong>{orderCode}</strong> không tồn tại trong hệ thống hoặc đã quá hạn và bị hủy.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-primary hover:bg-primary/90 px-5 py-2.5 text-xs font-bold text-primary-foreground transition-all shadow-md shadow-primary/25"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại trang chủ mua sắm</span>
        </Link>
      </div>
    );
  }

  // Ownership check before redirecting (never leak accessToken) or rendering sensitive props
  const userSession = await getUserSession();
  const adminSession = !userSession ? await requireAdminAuth() : null;
  const providedToken = resolvedSearchParams?.token;
  const isGuestOrder = !order.userId;
  const isTokenExpired = Boolean(
    order.createdAt &&
      Date.now() - new Date(order.createdAt).getTime() >
        30 * 24 * 60 * 60 * 1000
  );
  const hasValidToken = Boolean(
    providedToken &&
      order.accessToken &&
      !isTokenExpired &&
      (await constantTimeEqualStr(providedToken, order.accessToken))
  );

  const isAuthorized = Boolean(
    adminSession ||
      (order.userId && userSession?.userId === order.userId) ||
      (isGuestOrder && hasValidToken)
  );

  if (!isAuthorized) {
    const loginHref = `/login?callbackUrl=${encodeURIComponent(`/checkout/${orderCode}`)}`;
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 mb-4">
          <Lock className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-bold text-foreground mb-2">
          Yêu cầu xác thực quyền truy cập
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mb-6">
          {order.userId
            ? `Vui lòng đăng nhập đúng tài khoản đã đặt đơn #${orderCode} để xem hoặc thanh toán đơn hàng.`
            : `Đơn hàng #${orderCode} yêu cầu liên kết có chứa mã bảo mật hợp lệ.`}
        </p>
        <div className="flex items-center justify-center gap-3">
          {order.userId && (
            <Link
              href={loginHref}
              className="inline-flex items-center gap-2 rounded-xl bg-primary hover:bg-primary/90 px-5 py-2.5 text-xs font-bold text-primary-foreground transition-all shadow-md shadow-primary/25"
            >
              <span>Đăng nhập</span>
            </Link>
          )}
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-border px-5 py-2.5 text-xs font-bold text-foreground hover:bg-accent transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Trang chủ</span>
          </Link>
        </div>
      </div>
    );
  }

  // If already paid and fulfilled, immediately redirect to delivery screen
  if (
    order.status === "PAID" &&
    order.upstreamStatus !== "PENDING_UPSTREAM" &&
    order.upstreamStatus !== "FAILED"
  ) {
    const tokenQuery =
      isGuestOrder && hasValidToken && providedToken
        ? `?token=${encodeURIComponent(providedToken)}`
        : "";
    redirect(`/order-success/${orderCode}${tokenQuery}`);
  }

  const bankId = process.env.BANK_ID || "MB";
  const bankAccountNo = process.env.BANK_ACCOUNT_NO || "0987654321";
  const bankAccountName = process.env.BANK_ACCOUNT_NAME || "TRUONG CONG QUANG DAI";
  const bankInfo = SUPPORTED_BANKS[bankId];
  const bankName = bankInfo
    ? `${bankInfo.shortName} - ${bankInfo.name}`
    : "MBBank - Ngân hàng TMCP Quân Đội";

  const bankConfig: BankConfig = {
    bankId,
    bankName,
    accountNo: bankAccountNo,
    accountName: bankAccountName,
  };

  // Strip sensitive fields not needed on the checkout screen
  const sanitizedOrder = {
    ...order,
    deliveredItems: [],
    customerNote: null,
    refundInfo: null,
    upstreamError: null,
    accessToken: isGuestOrder && hasValidToken ? order.accessToken : null,
  };

  return <CheckoutClient order={sanitizedOrder} bankConfig={bankConfig} />;
}
