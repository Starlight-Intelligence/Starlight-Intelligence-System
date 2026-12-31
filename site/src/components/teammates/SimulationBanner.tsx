import { FlaskConical } from "lucide-react";

/** Sits above every Teammates screen for as long as its answers are simulated. */
export function SimulationBanner() {
  return (
    <div
      role="note"
      className="flex shrink-0 items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-200"
    >
      <FlaskConical aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span>
        <strong className="font-semibold">Interactive demo.</strong> No model is called, no tool runs and nothing is
        saved.
      </span>
    </div>
  );
}
