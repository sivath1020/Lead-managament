export const leadPhonePattern = "[0-9]{10,20}|\\+[1-9][0-9]{6,19}";
export const leadPhoneHint = "Enter up to 20 digits. Include + and the country code for international numbers.";

export function cleanLeadPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, "");
  return value.trimStart().startsWith("+") ? "+" + digits : digits;
}

export function limitLeadPhoneInput(value: string): string {
  const cleaned = cleanLeadPhoneInput(value);
  return cleaned.slice(0, cleaned.startsWith("+") ? 21 : 20);
}
