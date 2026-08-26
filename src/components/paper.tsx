import type { ReactNode } from "react";
import { CONFIDENCE_LABELS, confidenceBlockClass } from "@/lib/planner";

/** Bottom sheet on mobile, centred paper card on larger screens. */
export function PaperSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]"
      />
      <div className="rise card-paper relative z-10 max-h-[88vh] w-full overflow-y-auto rounded-b-none p-5 sm:max-w-md sm:rounded-b-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <span className="label-mono">ExamPilot</span>
            <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="font-mono text-[10px] uppercase tracking-widest text-soft hover:text-ink"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-accent";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="label-mono">{label}</span>
      <div className="mt-1">{children}</div>
      {hint ? <p className="mt-1 text-[11px] text-soft">{hint}</p> : null}
    </label>
  );
}

export function PrimaryButton({
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="rounded-xl bg-ink px-4 py-2.5 font-mono text-[10px] uppercase tracking-widest text-paper transition-colors hover:bg-accent disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function QuietButton({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="rounded-xl border border-line px-4 py-2.5 font-mono text-[10px] uppercase tracking-widest text-soft transition-colors hover:text-ink disabled:opacity-60"
    >
      {children}
    </button>
  );
}

/** Five blocks, no stars. Terracotta / mustard / sage. */
export function ConfidencePicker({
  value,
  onChange,
  showLabel = true,
}: {
  value: number;
  onChange: (v: number) => void;
  showLabel?: boolean;
}) {
  return (
    <div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((level) => (
          <button
            key={level}
            type="button"
            aria-label={`Confidence ${level} — ${CONFIDENCE_LABELS[level]}`}
            onClick={() => onChange(level)}
            className={`h-7 flex-1 rounded-lg transition-colors ${
              level <= value ? confidenceBlockClass(value) : "bg-line"
            } ${level === value ? "outline outline-2 outline-offset-2 outline-ink/30" : ""}`}
          />
        ))}
      </div>
      {showLabel ? (
        <p className="font-hand mt-1 text-lg leading-none text-soft">
          {value} — {CONFIDENCE_LABELS[value]}
        </p>
      ) : null}
    </div>
  );
}

/** Read-only confidence indicator used in lists. */
export function ConfidenceBar({ confidence }: { confidence: number }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((level) => (
        <span
          key={level}
          className={`size-3 rounded-[3px] ${
            level <= confidence ? confidenceBlockClass(confidence) : "bg-line"
          }`}
        />
      ))}
    </div>
  );
}
