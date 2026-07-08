/**
 * GrowEasy CRM record schema and the fixed enum values the assignment
 * requires. Keeping these as `const` tuples lets us derive both the
 * TypeScript union types and a runtime list to validate against (and to
 * hand to the AI as part of its instructions), so the two can never
 * drift apart.
 */

export const CRM_STATUS_VALUES = [
  "GOOD_LEAD_FOLLOW_UP",
  "DID_NOT_CONNECT",
  "BAD_LEAD",
  "SALE_DONE",
] as const;
export type CrmStatus = (typeof CRM_STATUS_VALUES)[number];

export const DATA_SOURCE_VALUES = [
  "leads_on_demand",
  "meridian_tower",
  "eden_park",
  "varah_swamy",
  "sarjapur_plots",
] as const;
export type DataSource = (typeof DATA_SOURCE_VALUES)[number];

export interface CrmRecord {
  created_at: string | null;
  name: string | null;
  email: string | null;
  country_code: string | null;
  mobile_without_country_code: string | null;
  company: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  lead_owner: string | null;
  crm_status: CrmStatus | null;
  crm_note: string | null;
  data_source: DataSource | null;
  possession_time: string | null;
  description: string | null;
}

export const CRM_FIELD_ORDER: (keyof CrmRecord)[] = [
  "created_at",
  "name",
  "email",
  "country_code",
  "mobile_without_country_code",
  "company",
  "city",
  "state",
  "country",
  "lead_owner",
  "crm_status",
  "crm_note",
  "data_source",
  "possession_time",
  "description",
];

/** A raw row from the uploaded CSV, before AI mapping. Column names are
 * whatever the source file used, so we keep them as an untyped bag. */
export type RawCsvRow = Record<string, string>;

/** One row after the AI pass, tagged with why it was kept or skipped. */
export interface ProcessedRecord {
  sourceRowIndex: number;
  status: "imported" | "skipped";
  reason?: string;
  record?: CrmRecord;
  raw: RawCsvRow;
}

export interface ImportResult {
  totalRows: number;
  totalImported: number;
  totalSkipped: number;
  imported: CrmRecord[];
  skipped: { sourceRowIndex: number; reason: string; raw: RawCsvRow }[];
}
