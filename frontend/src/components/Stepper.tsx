import type { Step } from "@/lib/types";

const STEPS: { key: Step; label: string }[] = [
  { key: "upload", label: "Upload" },
  { key: "preview", label: "Preview" },
  { key: "processing", label: "Confirm & Extract" },
  { key: "results", label: "Results" },
];

export function Stepper({ current }: { current: Step }) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <ol className="flex w-full items-center" aria-label="Import progress">
      {STEPS.map((step, i) => {
        const isDone = i < currentIndex;
        const isActive = i === currentIndex;
        return (
          <li key={step.key} className="flex flex-1 items-center last:flex-initial">
            <div className="flex flex-col items-center gap-2">
              <div
                className={[
                  "flex h-8 w-8 items-center justify-center rounded-full border font-mono text-xs transition-colors",
                  isDone
                    ? "border-primary bg-primary text-white"
                    : isActive
                      ? "border-primary text-primary bg-white dark:bg-canvasDark"
                      : "border-line dark:border-lineDark text-ink/40 dark:text-inkDark/40",
                ].join(" ")}
                aria-current={isActive ? "step" : undefined}
              >
                {isDone ? "✓" : String(i + 1).padStart(2, "0")}
              </div>
              <span
                className={[
                  "whitespace-nowrap text-xs font-medium",
                  isActive ? "text-ink dark:text-inkDark" : "text-ink/50 dark:text-inkDark/50",
                ].join(" ")}
              >
                {step.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className="mx-2 h-px flex-1 origin-left bg-line dark:bg-lineDark relative top-[-14px]">
                <div
                  className={[
                    "h-px bg-primary origin-left",
                    isDone ? "w-full animate-fillLine" : "w-0",
                  ].join(" ")}
                />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
