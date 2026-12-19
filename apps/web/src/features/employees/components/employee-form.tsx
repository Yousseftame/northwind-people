import {
  createEmployeeSchema,
  EMPLOYMENT_STATUSES,
  type CreateEmployeeData,
  type CreateEmployeeInput,
  type Employee,
} from "@ems/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { useId } from "react";
import { Controller, useForm, type FieldPath } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDepartments } from "@/features/departments/use-departments";
import { isApiError } from "@/lib/api-client";
import { STATUS_LABELS } from "@/lib/format";

type FormValues = CreateEmployeeInput;
const FIELD_NAMES = new Set<string>(Object.keys(createEmployeeSchema.shape));

function todayLocal(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function toFormValues(employee?: Employee): FormValues {
  return {
    firstName: employee?.firstName ?? "",
    lastName: employee?.lastName ?? "",
    email: employee?.email ?? "",
    phone: employee?.phone ?? "",
    jobTitle: employee?.jobTitle ?? "",
    departmentId: employee?.department.id ?? "",
    employmentStatus: employee?.employmentStatus ?? "ACTIVE",
    hireDate: employee?.hireDate ?? todayLocal(),
  };
}

interface EmployeeFormProps {
  employee?: Employee;
  /** Receives the validated values and, for edits, the names of the fields the user changed. */
  onSubmit: (values: CreateEmployeeData, changedFields: (keyof CreateEmployeeData)[]) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
}

/**
 * The SAME Zod schema validates here (instant feedback) and on the server (the real gate).
 * Server errors are mapped back onto the fields so the user sees them in the same place.
 */
export function EmployeeForm({ employee, onSubmit, onCancel, submitLabel }: EmployeeFormProps) {
  const departments = useDepartments();
  const formId = useId();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<FormValues, unknown, CreateEmployeeData>({
    resolver: zodResolver(createEmployeeSchema),
    defaultValues: toFormValues(employee),
    mode: "onTouched",
  });

  const submit = handleSubmit(async (values) => {
    const changed = (Object.keys(dirtyFields) as (keyof CreateEmployeeData)[]).filter((key) =>
      FIELD_NAMES.has(key),
    );
    try {
      await onSubmit(values, changed);
    } catch (error) {
      applyServerError(error, setError);
    }
  });

  const fieldId = (name: string) => `${formId}-${name}`;
  const errorId = (name: string) => `${formId}-${name}-error`;
  const a11y = (name: FieldPath<FormValues>) => ({
    id: fieldId(name),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? errorId(name) : undefined,
  });
  const fieldError = (name: FieldPath<FormValues>) => (
    <FieldError id={errorId(name)} message={errors[name]?.message} />
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {errors.root?.server && (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/5 text-destructive flex gap-2 rounded-md border p-3 text-sm"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errors.root.server.message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={fieldId("firstName")}>First name</Label>
          <Input autoComplete="off" {...register("firstName")} {...a11y("firstName")} />
          {fieldError("firstName")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={fieldId("lastName")}>Last name</Label>
          <Input autoComplete="off" {...register("lastName")} {...a11y("lastName")} />
          {fieldError("lastName")}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={fieldId("email")}>Work email</Label>
          <Input type="email" autoComplete="off" {...register("email")} {...a11y("email")} />
          {fieldError("email")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={fieldId("phone")}>
            Phone <span className="text-muted-foreground font-normal">(optional)</span>
          </Label>
          <Input type="tel" autoComplete="off" {...register("phone")} {...a11y("phone")} />
          {fieldError("phone")}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={fieldId("jobTitle")}>Job title</Label>
        <Input autoComplete="off" {...register("jobTitle")} {...a11y("jobTitle")} />
        {fieldError("jobTitle")}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor={fieldId("departmentId")}>Department</Label>
          <Controller
            control={control}
            name="departmentId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={!departments.data}>
                <SelectTrigger
                  ref={field.ref}
                  className="w-full"
                  onBlur={field.onBlur}
                  {...a11y("departmentId")}
                >
                  <SelectValue placeholder={departments.isPending ? "Loading…" : "Select…"} />
                </SelectTrigger>
                <SelectContent>
                  {departments.data?.map((department) => (
                    <SelectItem key={department.id} value={department.id}>
                      {department.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {fieldError("departmentId")}
          {departments.isError && (
            <p className="text-destructive text-xs">
              Couldn&apos;t load departments.{" "}
              <button type="button" className="font-medium underline" onClick={() => departments.refetch()}>
                Retry
              </button>
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={fieldId("employmentStatus")}>Status</Label>
          <Controller
            control={control}
            name="employmentStatus"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  ref={field.ref}
                  className="w-full"
                  onBlur={field.onBlur}
                  {...a11y("employmentStatus")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYMENT_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {fieldError("employmentStatus")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={fieldId("hireDate")}>Hire date</Label>
          <Input type="date" {...register("hireDate")} {...a11y("hireDate")} />
          {fieldError("hireDate")}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

/** Declared at module level: a component defined inside another component's render is re-created (and remounted) every render. */
function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} className="text-destructive text-xs">
      {message}
    </p>
  );
}

type SetError = ReturnType<typeof useForm<FormValues, unknown, CreateEmployeeData>>["setError"];

/** Put server-side errors where the user will look for them. */
function applyServerError(error: unknown, setError: SetError) {
  if (!isApiError(error)) {
    setError("root.server", { message: "Something went wrong. Please try again." });
    return;
  }
  if (error.code === "EMAIL_TAKEN") {
    setError(
      "email",
      { type: "server", message: "An employee with this email already exists" },
      { shouldFocus: true },
    );
    return;
  }
  const fieldErrors = error.details.filter((detail) => FIELD_NAMES.has(detail.path));
  if (error.code === "VALIDATION_ERROR" && fieldErrors.length > 0) {
    fieldErrors.forEach((detail, index) =>
      setError(
        detail.path as FieldPath<FormValues>,
        { type: "server", message: detail.message },
        { shouldFocus: index === 0 },
      ),
    );
    return;
  }
  setError("root.server", { message: error.message });
}
