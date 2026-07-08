"use client";

import { useMemo, useState } from "react";
import Papa from "papaparse";
import { CRM_FIELD_ORDER, type ImportResult } from "@/lib/types";

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ResultsTable({ result }: { result: ImportResult }) {
  const [tab, setTab] = useState<"imported" | "skipped">("imported");

  const importedCsv = useMemo(
    () => Papa.unparse({ fields: [...CRM_FIELD_ORDER], data: result.imported }),
    [result.imported]
  );

  const successRate = result.totalRows
    ? Math.round((result.totalImported / result.totalRows) * 100)
    : 0;

  return (
    <div>
      <div className="mb-6 grid grid-cols-3 gap-4">
        <StatCard label="Total rows" value={result.totalRows} />
        <StatCard label="Imported" value={result.totalImported} tone="success" />
        <StatCard label="Skipped" value={result.totalSkipped} tone="warn" />
      </div>

      <div className="mb-4 flex items-center justify-between">
        <div className="flex gap-1 rounded-lg bg-black/5 dark:bg-white/5 p-1">
          <TabButton active={tab === "imported"} onClick={() => setTab("imported")}>
            Imported ({result.totalImported})
          </TabButton>
          <TabButton active={tab === "skipped"} onClick={() => setTab("skipped")}>
            Skipped ({result.totalSkipped})
          </TabButton>
        </div>
        <button
          onClick={() => downloadTextFile("groweasy_crm_import.csv", importedCsv, "text/csv")}
          disabled={result.imported.length === 0}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          Download imported CSV
        </button>
      </div>

      <p className="mb-4 text-xs text-ink/50 dark:text-inkDark/50">
        {successRate}% of rows mapped cleanly to the CRM schema.
      </p>

      {tab === "imported" ? (
        <div className="max-h-[28rem] overflow-auto rounded-lg border border-line dark:border-lineDark">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-canvas dark:bg-canvasDark">
              <tr>
                {CRM_FIELD_ORDER.map((f) => (
                  <th
                    key={f}
                    className="whitespace-nowrap border-b border-line dark:border-lineDark px-3 py-2 font-mono text-xs font-medium uppercase tracking-wide text-ink/60 dark:text-inkDark/60"
                  >
                    {f}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.imported.map((rec, i) => (
                <tr key={i} className="odd:bg-black/[0.015] dark:odd:bg-white/[0.02]">
                  {CRM_FIELD_ORDER.map((f) => (
                    <td
                      key={f}
                      className="whitespace-nowrap border-b border-line dark:border-lineDark px-3 py-2 font-mono text-xs text-ink/80 dark:text-inkDark/80"
                    >
                      {rec[f] ?? <span className="text-ink/25">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
              {result.imported.length === 0 && (
                <tr>
                  <td
                    colSpan={CRM_FIELD_ORDER.length}
                    className="px-3 py-8 text-center text-sm text-ink/40"
                  >
                    No rows were imported.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="max-h-[28rem] overflow-auto rounded-lg border border-line dark:border-lineDark">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-canvas dark:bg-canvasDark">
              <tr>
                <th className="whitespace-nowrap border-b border-line dark:border-lineDark px-3 py-2 font-mono text-xs font-medium uppercase tracking-wide text-ink/60 dark:text-inkDark/60">
                  Row #
                </th>
                <th className="whitespace-nowrap border-b border-line dark:border-lineDark px-3 py-2 font-mono text-xs font-medium uppercase tracking-wide text-ink/60 dark:text-inkDark/60">
                  Reason
                </th>
                <th className="whitespace-nowrap border-b border-line dark:border-lineDark px-3 py-2 font-mono text-xs font-medium uppercase tracking-wide text-ink/60 dark:text-inkDark/60">
                  Raw data
                </th>
              </tr>
            </thead>
            <tbody>
              {result.skipped.map((s) => (
                <tr key={s.sourceRowIndex} className="odd:bg-black/[0.015] dark:odd:bg-white/[0.02]">
                  <td className="whitespace-nowrap border-b border-line dark:border-lineDark px-3 py-2 font-mono text-xs text-ink/80 dark:text-inkDark/80">
                    {s.sourceRowIndex + 1}
                  </td>
                  <td className="whitespace-nowrap border-b border-line dark:border-lineDark px-3 py-2 text-xs text-accent">
                    {s.reason}
                  </td>
                  <td className="border-b border-line dark:border-lineDark px-3 py-2 font-mono text-xs text-ink/60 dark:text-inkDark/60">
                    {Object.entries(s.raw)
                      .filter(([, v]) => v)
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(" · ")}
                  </td>
                </tr>
              ))}
              {result.skipped.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-3 py-8 text-center text-sm text-ink/40">
                    Nothing was skipped — every row mapped cleanly.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "success" | "warn";
}) {
  const toneClass =
    tone === "success" ? "text-success" : tone === "warn" ? "text-accent" : "text-ink dark:text-inkDark";
  return (
    <div className="rounded-lg border border-line dark:border-lineDark p-4">
      <p className="text-xs uppercase tracking-wide text-ink/50 dark:text-inkDark/50">{label}</p>
      <p className={`mt-1 font-display text-2xl font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={[
        "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
        active
          ? "bg-white dark:bg-canvasDark text-ink dark:text-inkDark shadow-sm"
          : "text-ink/50 dark:text-inkDark/50 hover:text-ink dark:hover:text-inkDark",
      ].join(" ")}
    >
      {children}
    </button>
  );
}
