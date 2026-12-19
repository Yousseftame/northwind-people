import type { Employee } from "@ems/contracts";
import { Plus, SearchX, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePermissions } from "@/features/auth/hooks/use-auth";
import { DeleteEmployeeDialog } from "@/features/employees/components/delete-employee-dialog";
import { EmployeeFilters } from "@/features/employees/components/employee-filters";
import { EmployeeFormDialog } from "@/features/employees/components/employee-form-dialog";
import { EmployeeStatsCards } from "@/features/employees/components/employee-stats-cards";
import { EmployeeTable, EmployeeTableSkeleton } from "@/features/employees/components/employee-table";
import { TablePagination } from "@/features/employees/components/table-pagination";
import { hasActiveFilters } from "@/features/employees/hooks/list-params";
import { useEmployeeListParams } from "@/features/employees/hooks/use-employee-list-params";
import { useEmployees } from "@/features/employees/hooks/use-employee-queries";

type FormTarget = { mode: "create" } | { mode: "edit"; employee: Employee } | null;

export function EmployeesPage() {
  const { params, setParams, resetFilters, resetVersion } = useEmployeeListParams();
  const employeesQuery = useEmployees(params);
  const { canEditEmployees } = usePermissions();
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);

  const meta = employeesQuery.data?.meta;
  const isPlaceholder = employeesQuery.isPlaceholderData;

  // If the current page no longer exists (e.g. we deleted the last row on the last page,
  // or someone opened ?page=99), jump to the last real page.
  useEffect(() => {
    if (!meta || isPlaceholder) return;
    if (meta.total === 0 && params.page > 1) setParams({ page: 1 }, { replace: true });
    else if (meta.totalPages > 0 && params.page > meta.totalPages)
      setParams({ page: meta.totalPages }, { replace: true });
  }, [meta, isPlaceholder, params.page, setParams]);

  const handleEdit = useCallback((employee: Employee) => setFormTarget({ mode: "edit", employee }), []);
  const handleDelete = useCallback((employee: Employee) => setDeleteTarget(employee), []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">
            Employees
          </h1>
          <p className="text-muted-foreground text-sm">
            {canEditEmployees
              ? "Manage your team members and their employment details."
              : "Browse team members and their employment details. You have read-only access."}
          </p>
        </div>
        {canEditEmployees && (
          <Button onClick={() => setFormTarget({ mode: "create" })}>
            <Plus aria-hidden /> Add employee
          </Button>
        )}
      </div>

      <EmployeeStatsCards />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="border-b p-4">
          <EmployeeFilters
            params={params}
            onChange={setParams}
            onReset={resetFilters}
            searchKey={resetVersion}
          />
        </div>

        {employeesQuery.isPending ? (
          <EmployeeTableSkeleton rows={params.limit > 10 ? 10 : params.limit} />
        ) : employeesQuery.isError && !employeesQuery.data ? (
          <ErrorState
            title="Couldn't load employees"
            error={employeesQuery.error}
            onRetry={() => employeesQuery.refetch()}
          />
        ) : employeesQuery.data.data.length === 0 ? (
          hasActiveFilters(params) ? (
            <EmptyState
              icon={SearchX}
              title="No matching employees"
              description="Try a different search term or remove some filters."
              action={
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Users}
              title="No employees yet"
              description={
                canEditEmployees
                  ? "Add your first team member to get started."
                  : "An administrator hasn't added anyone yet."
              }
              action={
                canEditEmployees ? (
                  <Button size="sm" onClick={() => setFormTarget({ mode: "create" })}>
                    <Plus aria-hidden /> Add employee
                  </Button>
                ) : undefined
              }
            />
          )
        ) : (
          <>
            <EmployeeTable
              employees={employeesQuery.data.data}
              sortBy={params.sortBy}
              sortOrder={params.sortOrder}
              onSortChange={(sortBy, sortOrder) => setParams({ sortBy, sortOrder })}
              onEdit={canEditEmployees ? handleEdit : undefined}
              onDelete={canEditEmployees ? handleDelete : undefined}
              isRefreshing={isPlaceholder}
            />
            <TablePagination
              meta={employeesQuery.data.meta}
              onPageChange={(page) => setParams({ page })}
              onLimitChange={(limit) => setParams({ limit })}
              disabled={isPlaceholder}
            />
          </>
        )}
      </Card>

      <EmployeeFormDialog
        open={canEditEmployees && formTarget !== null}
        onOpenChange={(open) => !open && setFormTarget(null)}
        employee={formTarget?.mode === "edit" ? formTarget.employee : undefined}
      />
      <DeleteEmployeeDialog employee={deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)} />
    </div>
  );
}
