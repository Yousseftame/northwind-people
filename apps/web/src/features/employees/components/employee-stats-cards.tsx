import { Plane, UserCheck, UserX, Users, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useEmployeeStats } from "../hooks/use-employee-queries";

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: number;
  hint?: string;
  icon: LucideIcon;
}) {
  return (
    <Card className="gap-0 py-5">
      <CardContent className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-muted-foreground text-sm font-medium">{label}</p>
          <p className="text-3xl font-semibold tracking-tight tabular-nums">{value.toLocaleString()}</p>
          {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
        </div>
        <div className="bg-muted rounded-md p-2">
          <Icon className="text-muted-foreground size-4" aria-hidden />
        </div>
      </CardContent>
    </Card>
  );
}

function percent(part: number, total: number) {
  return total === 0 ? "0% of total" : `${Math.round((part / total) * 100)}% of total`;
}

export function EmployeeStatsCards() {
  const { data, isPending, isError } = useEmployeeStats();

  if (isPending) {
    return (
      <div
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-busy="true"
        aria-label="Loading statistics"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-[106px] rounded-xl" />
        ))}
      </div>
    );
  }
  // Stats are secondary: if they fail, the table still works, so we fail quietly here.
  if (isError) return null;

  const { total, byStatus, byDepartment } = data;
  return (
    <section aria-label="Employee statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Total employees"
        value={total}
        hint={`Across ${byDepartment.length} departments`}
        icon={Users}
      />
      <StatCard
        label="Active"
        value={byStatus.ACTIVE}
        hint={percent(byStatus.ACTIVE, total)}
        icon={UserCheck}
      />
      <StatCard
        label="On leave"
        value={byStatus.ON_LEAVE}
        hint={percent(byStatus.ON_LEAVE, total)}
        icon={Plane}
      />
      <StatCard
        label="Terminated"
        value={byStatus.TERMINATED}
        hint={percent(byStatus.TERMINATED, total)}
        icon={UserX}
      />
    </section>
  );
}
