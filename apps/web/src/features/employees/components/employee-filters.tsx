import { EMPLOYMENT_STATUSES, type EmploymentStatus, type ListEmployeesQuery } from "@ems/contracts";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDepartments } from "@/features/departments/use-departments";
import { STATUS_LABELS } from "@/lib/format";
import { hasActiveFilters } from "../hooks/list-params";
import { SearchInput } from "./search-input";

// Radix Select cannot use "" as a value, so "all" means "no filter".
const ALL = "all";

export function EmployeeFilters({
  params,
  onChange,
  onReset,
  searchKey,
}: {
  params: ListEmployeesQuery;
  /** Changes on "Clear filters" to remount the search box (clears text and pending debounce). */
  searchKey: number;
  onChange: (change: Partial<ListEmployeesQuery>) => void;
  onReset: () => void;
}) {
  const departments = useDepartments();

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <SearchInput
        key={searchKey}
        value={params.search ?? ""}
        onChange={(search) => onChange({ search: search || undefined })}
      />

      <Select
        value={params.departmentId ?? ALL}
        onValueChange={(value) => onChange({ departmentId: value === ALL ? undefined : value })}
      >
        <SelectTrigger className="w-full sm:w-48" aria-label="Filter by department">
          <SelectValue placeholder="All departments" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All departments</SelectItem>
          {departments.data?.map((department) => (
            <SelectItem key={department.id} value={department.id}>
              {department.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={params.status ?? ALL}
        onValueChange={(value) =>
          onChange({ status: value === ALL ? undefined : (value as EmploymentStatus) })
        }
      >
        <SelectTrigger className="w-full sm:w-40" aria-label="Filter by status">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All statuses</SelectItem>
          {EMPLOYMENT_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {STATUS_LABELS[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasActiveFilters(params) && (
        <Button variant="ghost" size="sm" onClick={onReset} className="self-start sm:self-auto">
          <X aria-hidden /> Clear filters
        </Button>
      )}
    </div>
  );
}
