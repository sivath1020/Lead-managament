export function isTenDigitPhone(value: unknown): value is string {
  return typeof value === "string" && /^[0-9]{10}$/.test(value);
}
