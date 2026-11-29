export interface ParsedUpgradeAccount {
  line: string;
  user: string;
  pass: string;
  twoFa: string;
  isValid: boolean;
  errorReason?: string;
}

export interface UpgradeAccountValidationResult {
  valid: boolean;
  errorMessage?: string;
  accounts: ParsedUpgradeAccount[];
  formattedNote?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PLACEHOLDER_EMAILS = new Set([
  "email@gmail.com",
  "tenban@gmail.com",
  "nguyenvana@gmail.com",
  "example@gmail.com",
  "test@gmail.com",
]);

const PLACEHOLDER_PASSWORDS = new Set([
  "matkhau",
  "mậtkhẩu",
  "password",
  "pass",
  "mk",
  "123456",
]);

const PLACEHOLDER_TWO_FA = new Set([
  "2fa",
  "ma2fa",
  "mã2fa",
  "ma 2fa",
  "mã 2fa",
  "2facode",
  "code2fa",
  "totp",
  "secret",
  "backup",
  "backupcode",
  "none",
  "no",
  "khong",
  "không",
  "khongco",
  "khôngcó",
  "n/a",
  "na",
  "null",
  "undefined",
  "test",
  "example",
]);

const TRIVIAL_SEQUENCES = new Set([
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "01234567",
  "87654321",
  "654321",
]);

/**
 * Checks whether a product is an Account Upgrade service requiring `Gmail|MậtKhẩu|2FA`.
 */
export function isAccountUpgradeProduct(product: {
  slug?: string | null;
  title?: string | null;
}): boolean {
  const slugLower = (product.slug || "").toLowerCase();
  const titleLower = (product.title || "").toLowerCase();
  const isYoutube = slugLower.includes("youtube") || titleLower.includes("youtube");
  if (isYoutube) return false;
  return slugLower.includes("up-gemini") || titleLower.includes("up pro");
}

/**
 * Validates that a 2FA code / Google 8-digit backup code / TOTP secret key is actually usable
 * (non-empty, >= 6 non-space chars, and not a literal placeholder word like "2FA" or "N/A").
 */
export function validateTwoFaToken(rawTwoFa: string): { valid: boolean; reason?: string } {
  const trimmed = rawTwoFa.trim();
  if (!trimmed) {
    return {
      valid: false,
      reason:
        "Thiếu mã 2FA (bắt buộc nhập Mã dự phòng 8 số hoặc Khóa thiết lập Google 2FA).",
    };
  }

  const normalizedSpace = trimmed.toLowerCase().replace(/\s+/g, " ");
  const compact = trimmed.replace(/[\s-]+/g, "");
  const compactLower = compact.toLowerCase();

  if (
    PLACEHOLDER_TWO_FA.has(normalizedSpace) ||
    PLACEHOLDER_TWO_FA.has(compactLower)
  ) {
    return {
      valid: false,
      reason:
        `Mã 2FA "${trimmed}" không hợp lệ — không ghi chữ "2FA", hãy nhập Mã dự phòng 8 số hoặc Khóa thiết lập Google 2FA thật.`,
    };
  }

  if (trimmed.includes("@")) {
    return {
      valid: false,
      reason:
        "Ô Mã 2FA không thể là địa chỉ email. Vui lòng nhập Mã dự phòng 8 số hoặc Khóa thiết lập 2FA.",
    };
  }

  if (compact.length < 6) {
    return {
      valid: false,
      reason:
        `Mã 2FA "${trimmed}" quá ngắn (cần tối thiểu 6 ký tự, ví dụ Mã dự phòng 8 số hoặc Khóa thiết lập Google).`,
    };
  }

  if (/^(.)\1+$/.test(compact) || TRIVIAL_SEQUENCES.has(compactLower)) {
    return {
      valid: false,
      reason:
        `Mã 2FA "${trimmed}" có dạng giữ chỗ/mặc định, vui lòng kiểm tra lại mã thật trong Bảo mật Google.`,
    };
  }

  return { valid: true };
}

/**
 * Parses lines in either `Gmail|MậtKhẩu|2FA` text or stored `UPGRADE_ACCOUNT\n...` note format.
 */
export function parseUpgradeAccountLines(rawInput: string): ParsedUpgradeAccount[] {
  const cleaned = rawInput.replace(/^\s*UPGRADE_ACCOUNT\s*\r?\n?/i, "").trim();
  if (!cleaned) return [];

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const parts = line.split("|").map((p) => p.trim());
    const user = parts[0] || "";
    const pass = parts[1] || "";
    const twoFa = parts.slice(2).join(" | ").trim();

    if (!user || !EMAIL_REGEX.test(user) || PLACEHOLDER_EMAILS.has(user.toLowerCase())) {
      return {
        line,
        user,
        pass,
        twoFa,
        isValid: false,
        errorReason: `Dòng "${line}": Email "${user || "trống"}" chưa đúng định dạng Gmail hợp lệ.`,
      };
    }

    if (!pass || pass.length < 4 || PLACEHOLDER_PASSWORDS.has(pass.toLowerCase())) {
      return {
        line,
        user,
        pass,
        twoFa,
        isValid: false,
        errorReason: `Tài khoản "${user}" thiếu mật khẩu hợp lệ (ngăn cách bằng dấu |).`,
      };
    }

    if (parts.length < 3 || !twoFa) {
      return {
        line,
        user,
        pass,
        twoFa,
        isValid: false,
        errorReason: `Tài khoản "${user}" bị thiếu mã 2FA bắt buộc (đúng cú pháp: Gmail|MậtKhẩu|Mã2FA).`,
      };
    }

    const twoFaCheck = validateTwoFaToken(twoFa);
    if (!twoFaCheck.valid) {
      return {
        line,
        user,
        pass,
        twoFa,
        isValid: false,
        errorReason: `Tài khoản "${user}": ${twoFaCheck.reason}`,
      };
    }

    return {
      line,
      user,
      pass,
      twoFa,
      isValid: true,
    };
  });
}

export function formatUpgradeAccountNote(accounts: ParsedUpgradeAccount[]): string {
  return (
    `UPGRADE_ACCOUNT\n` +
    accounts.map((a) => `${a.user}|${a.pass}|${a.twoFa}`).join("\n")
  );
}

/**
 * Validates customerNote payload (frontend & backend SSOT) for Account Upgrade orders.
 */
export function validateUpgradeAccountsInput(
  rawInput: string | null | undefined,
  expectedQuantity?: number
): UpgradeAccountValidationResult {
  const accounts = parseUpgradeAccountLines(rawInput || "");

  if (accounts.length === 0) {
    return {
      valid: false,
      errorMessage:
        "Vui lòng nhập đầy đủ thông tin tài khoản nâng cấp gồm Gmail, Mật khẩu và Mã 2FA bắt buộc.",
      accounts,
    };
  }

  const invalid = accounts.find((a) => !a.isValid);
  if (invalid) {
    return {
      valid: false,
      errorMessage:
        invalid.errorReason ||
        `Dòng "${invalid.line}" chưa đúng định dạng Gmail|MậtKhẩu|Mã2FA.`,
      accounts,
    };
  }

  if (
    typeof expectedQuantity === "number" &&
    expectedQuantity > 0 &&
    accounts.length !== expectedQuantity
  ) {
    return {
      valid: false,
      errorMessage: `Số lượng đặt là ${expectedQuantity} nhưng hiện có ${accounts.length} tài khoản (vui lòng nhập đúng ${expectedQuantity} dòng Gmail|MậtKhẩu|Mã2FA).`,
      accounts,
    };
  }

  return {
    valid: true,
    accounts,
    formattedNote: formatUpgradeAccountNote(accounts),
  };
}
