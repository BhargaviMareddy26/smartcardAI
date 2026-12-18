export interface SanitizedInputResult {
  sanitizedText: string;
  redactedTypes: string[];
}

/**
 * Strips sensitive Indian financial identifiers (16-digit card numbers, CVV-like hints,
 * OTP codes, or full 10-character PAN numbers) so they are never sent to AI or stored.
 */
export function sanitizeSensitiveInputs(input: string): SanitizedInputResult {
  let text = input;
  const redactedTypes: string[] = [];

  // Full 10-character PAN format: AAAAA9999A
  const panRegex = /\b[A-Za-z]{5}[0-9]{4}[A-Za-z]\b/g;
  if (panRegex.test(text)) {
    text = text.replace(panRegex, '[REDACTED_PAN]');
    redactedTypes.push('Full PAN');
  }

  // 13 to 19 digit card numbers (with optional spaces or hyphens)
  const cardNumRegex = /\b(?:\d[ -]*?){13,19}\b/g;
  if (cardNumRegex.test(text)) {
    text = text.replace(cardNumRegex, '[REDACTED_CARD_NUMBER]');
    redactedTypes.push('Card Number');
  }

  // Explicit CVV / PIN / OTP / MPIN / Passcode / Password mentions followed by tokens
  const secretCodeRegex = /\b(cvv|cvc|pin|otp|mpin|ipin|passcode|password)\s*[:=-]?\s*[^\s,;]{3,32}/gi;
  if (secretCodeRegex.test(text)) {
    text = text.replace(secretCodeRegex, '$1 [REDACTED]');
    redactedTypes.push('CVV/PIN/OTP/Password');
  }

  return {
    sanitizedText: text,
    redactedTypes: Array.from(new Set(redactedTypes)),
  };
}
