import { PrismaClient } from "@prisma/client";

export const Role = {
  USER: "USER",
  ADMIN: "ADMIN",
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const ProductType = {
  LICENSE_KEY: "LICENSE_KEY",
  ACCOUNT: "ACCOUNT",
  COURSE_LINK: "COURSE_LINK",
} as const;
export type ProductType = (typeof ProductType)[keyof typeof ProductType];

export const ItemStatus = {
  AVAILABLE: "AVAILABLE",
  RESERVED: "RESERVED",
  SOLD: "SOLD",
} as const;
export type ItemStatus = (typeof ItemStatus)[keyof typeof ItemStatus];

export const OrderStatus = {
  PENDING: "PENDING",
  PAID: "PAID",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const FulfillmentType = {
  LOCAL_STOCK: "LOCAL_STOCK",
  API_DROPSHIP: "API_DROPSHIP",
} as const;
export type FulfillmentType = (typeof FulfillmentType)[keyof typeof FulfillmentType];

export const SupplierType = {
  MOCK: "MOCK",
  TAPHOAMMO: "TAPHOAMMO",
  TRUMTHE: "TRUMTHE",
  LOCKET_VN: "LOCKET_VN",
  HACKTIM: "HACKTIM",
  HACKLIKE17: "HACKLIKE17",
  GENZSHOP: "GENZSHOP",
  CUSTOM_REST: "CUSTOM_REST",
  TELEGRAM_BOT: "TELEGRAM_BOT",
  XOAINON_API: "XOAINON_API",
  DSHOP_API: "DSHOP_API",
  CAIDAT_LOCKET_API: "CAIDAT_LOCKET_API",
} as const;
export type SupplierType = (typeof SupplierType)[keyof typeof SupplierType];

export const MarkupType = {
  PERCENTAGE: "PERCENTAGE",
  FIXED_AMOUNT: "FIXED_AMOUNT",
} as const;
export type MarkupType = (typeof MarkupType)[keyof typeof MarkupType];

export const UpstreamStatus = {
  NOT_APPLICABLE: "NOT_APPLICABLE",
  PENDING_UPSTREAM: "PENDING_UPSTREAM",
  AWAITING_SUPPLIER_PAYMENT: "AWAITING_SUPPLIER_PAYMENT",
  PENDING_MANUAL: "PENDING_MANUAL",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  REFUNDED: "REFUNDED",
} as const;
export type UpstreamStatus = (typeof UpstreamStatus)[keyof typeof UpstreamStatus];

export const CouponType = {
  FIXED: "FIXED",
  PERCENT: "PERCENT",
} as const;
export type CouponType = (typeof CouponType)[keyof typeof CouponType];

export const DepositStatus = {
  PENDING: "PENDING",
  COMPLETED: "COMPLETED",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
} as const;
export type DepositStatus = (typeof DepositStatus)[keyof typeof DepositStatus];

export const WalletTransactionType = {
  TOPUP: "TOPUP",
  ORDER_PAYMENT: "ORDER_PAYMENT",
  REFUND: "REFUND",
  ADMIN_ADJUST: "ADMIN_ADJUST",
  AFFILIATE_COMMISSION: "AFFILIATE_COMMISSION",
  WITHDRAWAL: "WITHDRAWAL",
} as const;
export type WalletTransactionType = (typeof WalletTransactionType)[keyof typeof WalletTransactionType];

export const WithdrawalStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;
export type WithdrawalStatus = (typeof WithdrawalStatus)[keyof typeof WithdrawalStatus];

export const AffiliateTier = {
  NEWBIE: "NEWBIE",
  PRO: "PRO",
  MASTER: "MASTER",
} as const;
export type AffiliateTier = (typeof AffiliateTier)[keyof typeof AffiliateTier];

export const PaymentIntentStatus = {
  ACTIVE: "ACTIVE",
  EXPIRED: "EXPIRED",
  PAID: "PAID",
  SUPERSEDED: "SUPERSEDED",
  CANCELLED: "CANCELLED",
} as const;
export type PaymentIntentStatus = (typeof PaymentIntentStatus)[keyof typeof PaymentIntentStatus];

export const ReconciliationStatus = {
  MATCHED: "MATCHED",
  UNDERPAID: "UNDERPAID",
  OVERPAID: "OVERPAID",
  MISMATCH_MEMO: "MISMATCH_MEMO",
  EXPIRED_PAYMENT: "EXPIRED_PAYMENT",
  MANUAL_RESOLVED: "MANUAL_RESOLVED",
  UNMATCHED_ORDER: "UNMATCHED_ORDER",
} as const;
export type ReconciliationStatus = (typeof ReconciliationStatus)[keyof typeof ReconciliationStatus];

export const AuditAction = {
  RECONCILE_MATCH: "RECONCILE_MATCH",
  RECONCILE_REFUND: "RECONCILE_REFUND",
  RECONCILE_DISMISS: "RECONCILE_DISMISS",
  OVERRIDE_FULFILLMENT: "OVERRIDE_FULFILLMENT",
  RECONCILIATION_MATCH_FULFILL: "RECONCILE_MATCH",
  RECONCILIATION_REFUND: "RECONCILE_REFUND",
  RECONCILIATION_DISMISS: "RECONCILE_DISMISS",
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export const RefundStatus = {
  REFUND_REQUESTED: "REFUND_REQUESTED",
  REFUND_PENDING: "REFUND_PENDING",
  REFUNDED: "REFUNDED",
} as const;
export type RefundStatus = (typeof RefundStatus)[keyof typeof RefundStatus];

export const TopupStatus = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  RECONCILE_REQUIRED: "RECONCILE_REQUIRED",
  FAILED: "FAILED",
} as const;
export type TopupStatus = (typeof TopupStatus)[keyof typeof TopupStatus];

export const CodexBindingStatus = {
  ACTIVE: "ACTIVE",
  DISABLED: "DISABLED",
} as const;
export type CodexBindingStatus = (typeof CodexBindingStatus)[keyof typeof CodexBindingStatus];

export const SyncSnapshotStatus = {
  HEALTHY: "HEALTHY",
  WARNING_LOW_BALANCE: "WARNING_LOW_BALANCE",
  CRITICAL: "CRITICAL",
} as const;
export type SyncSnapshotStatus = (typeof SyncSnapshotStatus)[keyof typeof SyncSnapshotStatus];

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// Enable SQLite WAL mode + busy_timeout once in non-test runtime for multi-process safety
const globalForWal = globalThis as unknown as { __sqliteWalInit?: boolean };
if (
  !globalForWal.__sqliteWalInit &&
  process.env.NODE_ENV !== "test" &&
  process.env.VITEST !== "true" &&
  process.env.NEXT_PHASE !== "phase-production-build"
) {
  globalForWal.__sqliteWalInit = true;
  Promise.resolve()
    .then(async () => {
      await prisma.$executeRawUnsafe("PRAGMA journal_mode = WAL;");
      await prisma.$executeRawUnsafe("PRAGMA busy_timeout = 5000;");
      await prisma.$executeRawUnsafe("PRAGMA synchronous = NORMAL;");
    })
    .catch(() => {
      // Safe fallback if running against non-SQLite provider or read-only build step
    });
}

export default prisma;
