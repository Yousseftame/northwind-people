import { ArrowLeft, Calendar, Mail, Pencil, Phone, Trash2, UserX } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/features/auth/hooks/use-auth";
import { DeleteEmployeeDialog } from "@/features/employees/components/delete-employee-dialog";
import { EmployeeFormDialog } from "@/features/employees/components/employee-form-dialog";
import { StatusBadge } from "@/features/employees/components/status-badge";
import { useEmployee } from "@/features/employees/hooks/use-employee-queries";
import { isApiError } from "@/lib/api-client";
import { formatDate, formatDateTime, initials } from "@/lib/format";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

export function EmployeeDetailsPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { data: employee, isPending, isError, error, refetch } = useEmployee(id);
  const { canEditEmployees } = usePermissions();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const backLink = (
    <Button variant="ghost" size="sm" asChild className="-ml-2">
      <Link to="/employees">
        <ArrowLeft aria-hidden /> Back to employees
      </Link>
    </Button>
  );

  if (isPending) {
    return (
      <div className="space-y-6" aria-busy="true">
        {backLink}
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (isError) {
    // 404 = no such employee; 400 = the id in the URL is not even a valid UUID. Both mean "not found" to a user.
    const notFound = isApiError(error) && (error.status === 404 || error.status === 400);
    return (
      <div className="space-y-6">
        {backLink}
        <Card>
          {notFound ? (
            <EmptyState
              icon={UserX}
              title="Employee not found"
              description="This employee doesn't exist or has been deleted."
              action={
                <Button asChild size="sm">
                  <Link to="/employees">View all employees</Link>
                </Button>
              }
            />
          ) : (
            <ErrorState title="Couldn't load this employee" error={error} onRetry={() => refetch()} />
          )}
        </Card>
      </div>
    );
  }

  const fullName = `${employee.firstName} ${employee.lastName}`;
  return (
    <div className="space-y-6">
      {backLink}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div
            className="bg-primary text-primary-foreground flex size-14 items-center justify-center rounded-full text-lg font-semibold"
            aria-hidden
          >
            {initials(employee.firstName, employee.lastName)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">
                {fullName}
              </h1>
              <StatusBadge status={employee.employmentStatus} />
            </div>
            <p className="text-muted-foreground text-sm">
              {employee.jobTitle} · {employee.department.name}
            </p>
          </div>
        </div>
        {canEditEmployees && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil aria-hidden /> Edit
            </Button>
            <Button
              variant="outline"
              className="text-destructive hover:text-destructive"
              onClick={() => setDeleting(true)}
            >
              <Trash2 aria-hidden /> Delete
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Employment</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-6 sm:grid-cols-2">
              <Field label="Job title">{employee.jobTitle}</Field>
              <Field label="Department">{employee.department.name}</Field>
              <Field label="Status">
                <StatusBadge status={employee.employmentStatus} />
              </Field>
              <Field label="Hire date">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="text-muted-foreground size-3.5" aria-hidden />
                  {formatDate(employee.hireDate)}
                </span>
              </Field>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Contact</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-5">
              <Field label="Email">
                <a
                  href={`mailto:${employee.email}`}
                  className="inline-flex max-w-full items-center gap-1.5 hover:underline"
                >
                  <Mail className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                  <span className="break-all">{employee.email}</span>
                </a>
              </Field>
              <Field label="Phone">
                {employee.phone ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="text-muted-foreground size-3.5" aria-hidden />
                    {employee.phone}
                  </span>
                ) : (
                  <span className="text-muted-foreground">Not provided</span>
                )}
              </Field>
            </dl>
          </CardContent>
        </Card>
      </div>

      <p className="text-muted-foreground text-xs">
        Created {formatDateTime(employee.createdAt)} · Last updated {formatDateTime(employee.updatedAt)}
      </p>

      <EmployeeFormDialog open={canEditEmployees && editing} onOpenChange={setEditing} employee={employee} />
      <DeleteEmployeeDialog
        employee={canEditEmployees && deleting ? employee : null}
        onOpenChange={setDeleting}
        onDeleted={() => navigate("/employees", { replace: true })}
      />
    </div>
  );
}
