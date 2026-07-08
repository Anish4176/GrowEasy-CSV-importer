import Papa from "papaparse";
import type { RawCsvRow } from "./types";

export interface ParsedCsvPreview {
  headers: string[];
  rows: RawCsvRow[];
  totalRowCount: number;
}

const PREVIEW_ROW_LIMIT = 50;

/**
 * Client-side parse used ONLY to render the preview table (step 2). No AI
 * runs here -- this is purely so the user can see what they're about to
 * import before confirming. The backend re-parses the raw file itself
 * when the user confirms, so this parse never needs to be perfect.
 */
export function parseCsvForPreview(file: File): Promise<ParsedCsvPreview> {
  return new Promise((resolve, reject) => {
    Papa.parse<RawCsvRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const headers = results.meta.fields ?? [];
        const allRows = results.data.filter((row) =>
          Object.values(row).some((v) => v && String(v).trim().length > 0)
        );
        resolve({
          headers,
          rows: allRows.slice(0, PREVIEW_ROW_LIMIT),
          totalRowCount: allRows.length,
        });
      },
      error: (err: Error) => reject(err),
    });
  });
}
