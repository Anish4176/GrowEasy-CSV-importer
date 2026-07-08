import type { RawCsvRow } from "@/lib/types";

interface PreviewTableProps {
  headers: string[];
  rows: RawCsvRow[];
  totalRowCount: number;
}

export function PreviewTable({ headers, rows, totalRowCount }: PreviewTableProps) {
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="font-display text-base font-medium text-ink dark:text-inkDark">
          Raw file preview
        </h3>
        <p className="text-xs text-ink/50 dark:text-inkDark/50">
          Showing {rows.length} of {totalRowCount} rows · columns are shown exactly as in your
          file
        </p>
      </div>
      <div className="max-h-96 overflow-auto rounded-lg border border-line dark:border-lineDark">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 bg-canvas dark:bg-canvasDark">
            <tr>
              {headers.map((h) => (
                <th
                  key={h}
                  className="whitespace-nowrap border-b border-line dark:border-lineDark px-3 py-2 font-mono text-xs font-medium uppercase tracking-wide text-ink/60 dark:text-inkDark/60"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={i}
                className="odd:bg-black/[0.015] dark:odd:bg-white/[0.02] hover:bg-primary/5"
              >
                {headers.map((h) => (
                  <td
                    key={h}
                    className="whitespace-nowrap border-b border-line dark:border-lineDark px-3 py-2 font-mono text-xs text-ink/80 dark:text-inkDark/80"
                  >
                    {row[h] || <span className="text-ink/25">—</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
