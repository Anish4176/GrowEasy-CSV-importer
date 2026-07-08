import { parse } from "csv-parse/sync";
import type { RawCsvRow } from "../types/crm";

export class CsvParseError extends Error {}

/**
 * Parses an uploaded CSV buffer into an array of raw row objects, keyed
 * by whatever headers the source file happens to use. We deliberately do
 * NOT try to normalize/guess column names here -- that mapping problem is
 * the AI's job (see ai.service.ts). This layer's only responsibility is
 * "turn bytes into rows reliably."
 */
export function parseCsvBuffer(buffer: Buffer): RawCsvRow[] {
  let records: RawCsvRow[];

  try {
    records = parse(buffer, {
      columns: (header: string[]) =>
        header.map((h) => (h ?? "").trim()).map((h) => (h.length ? h : "UNNAMED_COLUMN")),
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      bom: true,
    }) as RawCsvRow[];
  } catch (err) {
    throw new CsvParseError(
      err instanceof Error ? `Failed to parse CSV: ${err.message}` : "Failed to parse CSV"
    );
  }

  if (!records.length) {
    throw new CsvParseError("The CSV file has no data rows.");
  }

  // Drop rows that are entirely empty (common trailing-blank-line issue).
  return records.filter((row) => Object.values(row).some((v) => v && v.trim().length > 0));
}

/** Splits an array into fixed-size chunks, preserving order. */
export function chunk<T>(items: T[], size: number): T[][] {
  if (size <= 0) throw new Error("chunk size must be > 0");
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}
