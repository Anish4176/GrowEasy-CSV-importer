"use client";

import { useCallback, useState } from "react";
import { Stepper } from "@/components/Stepper";
import { FileDropzone } from "@/components/FileDropzone";
import { PreviewTable } from "@/components/PreviewTable";
import { ResultsTable } from "@/components/ResultsTable";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { parseCsvForPreview, type ParsedCsvPreview } from "@/lib/csv";
import { importCsvFile, ApiError } from "@/lib/api";
import type { ImportResult, Step } from "@/lib/types";

export default function Home() {
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ParsedCsvPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelected = useCallback(async (selected: File) => {
    setError(null);
    setFile(selected);
    try {
      const parsed = await parseCsvForPreview(selected);
      setPreview(parsed);
      setStep("preview");
    } catch {
      setError("Couldn't read that file. Make sure it's a valid CSV.");
    }
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!file) return;
    setStep("processing");
    setError(null);
    try {
      const res = await importCsvFile(file);
      setResult(res);
      setStep("results");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong during import.");
      setStep("preview");
    }
  }, [file]);

  const handleReset = useCallback(() => {
    setStep("upload");
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
  }, []);

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <header className="mb-10">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">GrowEasy CRM</p>
        <h1 className="mt-2 font-display text-3xl font-bold">CSV Importer</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/60 dark:text-inkDark/60">
          Upload any lead-export CSV — column names and order don&apos;t matter. AI maps each row
          onto the CRM schema, and anything that can&apos;t be mapped confidently is flagged
          instead of silently dropped.
        </p>
      </header>

      <div className="mb-10">
        <Stepper current={step} />
      </div>

      <section className="rounded-2xl border border-line dark:border-lineDark bg-white/60 dark:bg-white/[0.02] p-6 sm:p-8">
        {step === "upload" && <FileDropzone onFileSelected={handleFileSelected} error={error} />}

        {step === "preview" && preview && (
          <div>
            <PreviewTable
              headers={preview.headers}
              rows={preview.rows}
              totalRowCount={preview.totalRowCount}
            />
            {error && (
              <p className="mt-4 text-sm text-accent" role="alert">
                {error}
              </p>
            )}
            <div className="mt-6 flex items-center gap-3">
              <button
                onClick={handleConfirm}
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-primary-dark"
              >
                Confirm &amp; run AI extraction
              </button>
              <button
                onClick={handleReset}
                className="rounded-lg px-5 py-2.5 text-sm font-medium text-ink/60 dark:text-inkDark/60 hover:text-ink dark:hover:text-inkDark"
              >
                Choose a different file
              </button>
            </div>
          </div>
        )}

        {step === "processing" && (
          <LoadingSpinner label={`Mapping ${preview?.totalRowCount ?? ""} rows onto the CRM schema…`} />
        )}

        {step === "results" && result && (
          <div>
            <ResultsTable result={result} />
            <div className="mt-6">
              <button
                onClick={handleReset}
                className="rounded-lg border border-line dark:border-lineDark px-5 py-2.5 text-sm font-medium hover:border-primary/50"
              >
                Import another file
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
