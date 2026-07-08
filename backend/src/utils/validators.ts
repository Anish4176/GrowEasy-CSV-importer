import { CRM_STATUS_VALUES, DATA_SOURCE_VALUES, type CrmRecord } from "../types/crm";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Accepts digits, spaces, dashes, parens; requires at least 6 digits overall.
const MOBILE_DIGITS_MIN = 6;

export function looksLikeEmail(value: string | null | undefined): boolean {
  if (!value) return false;
  return EMAIL_RE.test(value.trim());
}

export function looksLikeMobile(value: string | null | undefined): boolean {
  if (!value) return false;
  const digitCount = value.replace(/\D/g, "").length;
  return digitCount >= MOBILE_DIGITS_MIN;
}

/** JS `new Date(x)` must not produce Invalid Date. Empty/null is allowed
 * through (field is optional) -- callers decide if blank dates matter. */
export function isValidJsDate(value: string | null | undefined): boolean {
  if (!value) return true;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}

export function isValidCrmStatus(value: string | null | undefined): boolean {
  if (!value) return true;
  return (CRM_STATUS_VALUES as readonly string[]).includes(value);
}

export function isValidDataSource(value: string | null | undefined): boolean {
  if (!value) return true;
  return (DATA_SOURCE_VALUES as readonly string[]).includes(value);
}

/**
 * Final, code-enforced pass over a record the AI produced. We never trust
 * the model to perfectly honor every constraint in the prompt, so every
 * rule from the assignment ("AI Instructions" section) is re-checked
 * here. Invalid enum values are nulled out rather than causing a skip --
 * only the "no email AND no mobile" rule causes a skip.
 */
export function sanitizeCrmRecord(record: CrmRecord): {
  record: CrmRecord;
  skipReason: string | null;
} {
  const cleaned: CrmRecord = { ...record };

  if (!isValidCrmStatus(cleaned.crm_status)) cleaned.crm_status = null;
  if (!isValidDataSource(cleaned.data_source)) cleaned.data_source = null;
  if (!isValidJsDate(cleaned.created_at)) cleaned.created_at = null;

  const hasEmail = looksLikeEmail(cleaned.email);
  const hasMobile = looksLikeMobile(cleaned.mobile_without_country_code);

  if (!hasEmail && !hasMobile) {
    return { record: cleaned, skipReason: "No valid email or mobile number found" };
  }

  return { record: cleaned, skipReason: null };
}
