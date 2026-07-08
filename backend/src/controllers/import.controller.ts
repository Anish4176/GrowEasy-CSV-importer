import type { Request, Response, NextFunction } from "express";
import { chunk, parseCsvBuffer, CsvParseError } from "../services/csv.service";
import { extractCrmBatch } from "../services/ai.service";
import { sanitizeCrmRecord } from "../utils/validators";
import type { ImportResult, RawCsvRow } from "../types/crm";

const BATCH_SIZE = Number(process.env.AI_BATCH_SIZE || 20);

export async function importCsv(req: Request, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: "No CSV file uploaded (field name: 'file')." });
      return;
    }

    let rawRows: RawCsvRow[];
    try {
      rawRows = parseCsvBuffer(file.buffer);
    } catch (err) {
      if (err instanceof CsvParseError) {
        res.status(400).json({ error: err.message });
        return;
      }
      throw err;
    }

    const batches = chunk(rawRows, BATCH_SIZE);
    const result: ImportResult = {
      totalRows: rawRows.length,
      totalImported: 0,
      totalSkipped: 0,
      imported: [],
      skipped: [],
    };

    let rowCursor = 0;

    // Batches run sequentially to respect provider rate limits and keep
    // memory bounded; each batch's failure is isolated so one bad batch
    // doesn't take down the whole import.
    for (const batch of batches) {
      const batchStartIndex = rowCursor;
      try {
        const extracted = await extractCrmBatch(batch);

        extracted.forEach((rec, i) => {
          const sourceRowIndex = batchStartIndex + i;
          const raw = batch[i];
          const { record, skipReason } = sanitizeCrmRecord(rec);

          if (skipReason) {
            result.skipped.push({ sourceRowIndex, reason: skipReason, raw });
          } else {
            result.imported.push(record);
          }
        });
      } catch (err) {
        // If the AI call itself failed after retries, skip every row in
        // this batch rather than losing the whole import.
        const reason = err instanceof Error ? err.message : "AI extraction failed";
        batch.forEach((raw, i) => {
          result.skipped.push({ sourceRowIndex: batchStartIndex + i, reason, raw });
        });
      }
      rowCursor += batch.length;
    }

    result.totalImported = result.imported.length;
    result.totalSkipped = result.skipped.length;

    res.json(result);
    return;
  } catch (err) {
    next(err);
  }
}
