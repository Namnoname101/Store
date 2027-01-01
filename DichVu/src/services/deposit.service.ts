import prisma, { DepositStatus } from "@/lib/prisma";
import { generateVietQrUrl } from "@/lib/vietqr";

export const MIN_DEPOSIT_AMOUNT = 20000;
export const MAX_DEPOSIT_AMOUNT = 50000000;
const DEPOSIT_EXPIRATION_MINUTES = 30;

export interface DepositBankInfo {
  bankId: string;
  accountNo: string;
  accountName: string;
}

export function getDepositBankInfo(): DepositBankInfo {
  return {
    bankId: process.env.BANK_ID || "TPB",
    accountNo: process.env.BANK_ACCOUNT_NO || "89218698888",
    accountName: process.env.BANK_ACCOUNT_NAME || "TRUONG CONG QUANG DAI",
  };
}

function generateDepositCode(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `NAP${digits}`;
}

export interface DepositOrderResponse {
  id: string;
  depositCode: string;
  amount: number;
  status: string;
  qrCodeUrl: string;
  bankInfo: DepositBankInfo;
  expiresAt: string;
  createdAt: string;
}

export async function createDepositOrder(
  userId: string,
  amount: number
): Promise<DepositOrderResponse> {
  if (
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < MIN_DEPOSIT_AMOUNT
  ) {
    throw new Error(
      `Số tiền nạp tối thiểu là ${MIN_DEPOSIT_AMOUNT.toLocaleString("vi-VN")}đ và phải là số nguyên hợp lệ`
    );
  }
  if (amount > MAX_DEPOSIT_AMOUNT) {
    throw new Error(
      `Số tiền nạp tối đa mỗi lần là ${MAX_DEPOSIT_AMOUNT.toLocaleString("vi-VN")}đ`
    );
  }

  const cleanAmount = amount;
  const bankInfo = getDepositBankInfo();
  const expiresAt = new Date(Date.now() + DEPOSIT_EXPIRATION_MINUTES * 60 * 1000);

  let deposit: any = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const depositCode = generateDepositCode();
    try {
      deposit = await prisma.depositOrder.create({
        data: {
          depositCode,
          userId,
          amount: cleanAmount,
          status: DepositStatus.PENDING,
          expiresAt,
        },
      });
      break;
    } catch (err: any) {
      if (err?.code === "P2002" && attempt < 7) continue;
      throw err;
    }
  }

  if (!deposit) {
    throw new Error("Không thể khởi tạo mã nạp tiền duy nhất. Vui lòng thử lại.");
  }

  const qrCodeUrl = generateVietQrUrl(
    bankInfo.bankId,
    bankInfo.accountNo,
    cleanAmount,
    deposit.depositCode,
    "compact2"
  );

  return {
    id: deposit.id,
    depositCode: deposit.depositCode,
    amount: deposit.amount,
    status: deposit.status,
    qrCodeUrl,
    bankInfo,
    expiresAt: deposit.expiresAt.toISOString(),
    createdAt: deposit.createdAt.toISOString(),
  };
}

export interface DepositStatusResponse {
  id: string;
  depositCode: string;
  amount: number;
  status: string;
  isPaid: boolean;
  isExpired: boolean;
  paidAt?: string | null;
  expiresAt: string;
  createdAt: string;
  bankInfo: DepositBankInfo;
  qrCodeUrl: string;
}

export async function getDepositOrderStatus(
  depositCode: string,
  userId?: string
): Promise<DepositStatusResponse> {
  const deposit = await prisma.depositOrder.findUnique({
    where: { depositCode },
  });

  if (!deposit) {
    throw new Error(`Không tìm thấy lệnh nạp tiền "${depositCode}"`);
  }

  if (userId && deposit.userId !== userId) {
    throw new Error("Bạn không có quyền xem lệnh nạp tiền này");
  }

  const now = new Date();
  let currentStatus = deposit.status;
  const isExpired = currentStatus === DepositStatus.PENDING && now > deposit.expiresAt;

  if (isExpired && currentStatus === DepositStatus.PENDING) {
    const expired = await prisma.depositOrder.updateMany({
      where: { id: deposit.id, status: DepositStatus.PENDING },
      data: { status: DepositStatus.EXPIRED },
    });
    if (expired.count > 0) {
      currentStatus = DepositStatus.EXPIRED;
    } else {
      const fresh = await prisma.depositOrder.findUnique({
        where: { id: deposit.id },
        select: { status: true },
      });
      if (fresh) currentStatus = fresh.status;
    }
  }

  const bankInfo = getDepositBankInfo();
  const qrCodeUrl = generateVietQrUrl(
    bankInfo.bankId,
    bankInfo.accountNo,
    deposit.amount,
    deposit.depositCode,
    "compact2"
  );

  return {
    id: deposit.id,
    depositCode: deposit.depositCode,
    amount: deposit.amount,
    status: currentStatus,
    isPaid: currentStatus === DepositStatus.COMPLETED,
    isExpired: currentStatus === DepositStatus.EXPIRED,
    paidAt: deposit.paidAt ? deposit.paidAt.toISOString() : null,
    expiresAt: deposit.expiresAt.toISOString(),
    createdAt: deposit.createdAt ? deposit.createdAt.toISOString() : new Date().toISOString(),
    bankInfo,
    qrCodeUrl,
  };
}
