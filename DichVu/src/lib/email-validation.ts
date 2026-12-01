export const EMAIL_ADDRESS_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates that a non-empty value is a complete email address including domain extension (e.g. user@gmail.com).
 */
export function isValidEmailAddress(email: unknown): email is string {
  if (!email || typeof email !== "string") return false;
  return EMAIL_ADDRESS_REGEX.test(email.trim());
}
