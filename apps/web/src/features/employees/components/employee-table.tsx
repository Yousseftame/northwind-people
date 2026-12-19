import { EMPLOYEE_SORT_FIELDS, type Employee, type EmployeeSortField, type SortOrder } from "@ems/contracts";
import { createColumnHelper, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

const columnHelper = createColumnHelper<Employee>();
const SORTABLE = new Set<string>(EMPLOYEE_SORT_FIELDS);

/** Columns hidden on small screens to keep the table readable. */
const RESPONSIVE: Record<string, string> = {
  jobTitle: "hidden lg:table-cell",
  department: "hidden md:table-cell",
  hireDate: "hidden xl:table-cell",
};

interface EmployeeTableProps {
  employees: Employee[];
  sortBy: EmployeeSortField;
  sortOrder: SortOrder;
  onSortChange: (sortBy: EmployeeSortField, sortOrder: SortOrder) => void;
  /** Omit (read-only users) to show only "View details". */
  onEdit?: (employee: Employee) => void;
  onDelete?: (employee: Employee) => void;
  /** True while the previous page is shown as a placeholder: rows are not interactive. */
  isRefreshing?: boolean;
}

/**
 * TanStack Table is "headless": it organises rows/columns, we render the markup.
 * manualSorting + manualPagination = the SERVER sorts and pages; the table just displays.
 */
export function EmployeeTable({
  employees,
  sortBy,
  sortOrder,
  onSortChange,
  onEdit,
  onDelete,
  isRefreshing,
}: EmployeeTableProps) {
  const columns = useMemo(
    () => [
      columnHelper.accessor((row) => `${row.firstName} ${row.lastName}`, {
        id: "firstName",
        header: "Name",
        cell: ({ row }) => {
          const employee = row.original;
          return (
            <div className="flex items-center gap-3">
              <div
                className="bg-secondary text-secondary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                aria-hidden
              >
                {initials(employee.firstName, employee.lastName)}
              </div>
              <div className="min-w-0">
                <Link
                  to={`/employees/${employee.id}`}
                  className="block truncate font-medium hover:underline focus-visible:underline"
                >
                  {employee.firstName} {employee.lastName}
                </Link>
                <p className="text-muted-foreground truncate text-xs">{employee.email}</p>
              </div>
            </div>
          );
        },
      }),
      columnHelper.accessor("jobTitle", { header: "Job title" }),
      columnHelper.accessor((row) => row.department.name, { id: "department", header: "Department" }),
      columnHelper.accessor("employmentStatus", {
        header: "Status",
        cell: ({ getValue }) => <StatusBadge status={getValue()} />,
      }),
      columnHelper.accessor("hireDate", {
        header: "Hire date",
        cell: ({ getValue }) => <span className="tabular-nums">{formatDate(getValue())}</span>,
      }),
      columnHelper.display({
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <RowActions employee={row.original} onEdit={onEdit} onDelete={onDelete} disabled={isRefreshing} />
        ),
      }),
    ],
    [onEdit, onDelete, isRefreshing],
  );

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table v8 is not React-Compiler aware; we don't use the compiler.
  const table = useReactTable({
    data: employees,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
    manualSorting: true,
    manualPagination: true,
  });

  function toggleSort(field: EmployeeSortField) {
    if (field === sortBy) onSortChange(field, sortOrder === "asc" ? "desc" : "asc");
    else onSortChange(field, "asc");
  }

  return (
    <Table
      className={cn("transition-opacity", isRefreshing && "opacity-60")}
      aria-busy={isRefreshing || undefined}
    >
      <TableHeader>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id} className="hover:bg-transparent">
            {headerGroup.headers.map((header) => {
              const id = header.column.id;
              const sortable = SORTABLE.has(id);
              const active = sortable && sortBy === id;
              const content = flexRender(header.column.columnDef.header, header.getContext());
              return (
                <TableHead
                  key={header.id}
                  className={cn("first:pl-4", RESPONSIVE[id], id === "actions" && "w-12")}
                  aria-sort={active ? (sortOrder === "asc" ? "ascending" : "descending") : undefined}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(id as EmployeeSortField)}
                      className="hover:text-foreground -ml-1 inline-flex items-center gap-1 rounded px-1 py-0.5"
                    >
                      {content}
                      {active ? (
                        sortOrder === "asc" ? (
                          <ArrowUp className="size-3.5" aria-hidden />
                        ) : (
                          <ArrowDown className="size-3.5" aria-hidden />
                        )
                      ) : (
                        <ArrowUpDown className="size-3.5 opacity-40" aria-hidden />
                      )}
                    </button>
                  ) : (
                    content
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id}>
            {row.getVisibleCells().map((cell) => (
              <TableCell key={cell.id} className={cn("first:pl-4", RESPONSIVE[cell.column.id])}>
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function RowActions({
  employee,
  onEdit,
  onDelete,
  disabled,
}: {
  employee: Employee;
  onEdit?: (employee: Employee) => void;
  onDelete?: (employee: Employee) => void;
  disabled?: boolean;
}) {
  const name = `${employee.firstName} ${employee.lastName}`;
  return (
    // modal={false}: the menu closes cleanly before our dialog opens (avoids two competing focus traps).
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`} disabled={disabled}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link to={`/employees/${employee.id}`}>
            <Eye /> View details
          </Link>
        </DropdownMenuItem>
        {onEdit && (
          <DropdownMenuItem onSelect={() => onEdit(employee)}>
            <Pencil /> Edit
          </DropdownMenuItem>
        )}
        {onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(employee)}>
              <Trash2 /> Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function EmployeeTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="divide-y" aria-busy="true" aria-label="Loading employees">
      <div className="flex gap-4 px-4 py-3">
        <Skeleton className="h-4 w-24" />
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="hidden h-3.5 w-32 md:block" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}
