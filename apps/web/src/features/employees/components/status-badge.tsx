import type { EmploymentStatus } from "@ems/contracts";
import { cn } from "@/lib/utils";
import { STATUS_LABELS } from "@/lib/format";

const STYLES: Record<EmploymentStatus, string> = {
  ACTIVE: "bg-success/10 text-success ring-success/25",
  ON_LEAVE: "bg-warning/10 text-[oklch(0.5_0.12_70)] ring-warning/30",
  TERMINATED: "bg-muted text-muted-foreground ring-border",
};

export function StatusBadge({ status }: { status: EmploymentStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        STYLES[status],
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {STATUS_LABELS[status]}
    </span>
  );
}
