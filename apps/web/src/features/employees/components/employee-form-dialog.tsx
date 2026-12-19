import type { CreateEmployeeData, Employee, UpdateEmployeeInput } from "@ems/contracts";
import { toast } from "sonner";
import { useRestoreFocus } from "@/hooks/use-restore-focus";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCreateEmployee, useUpdateEmployee } from "../hooks/use-employee-mutations";
import { EmployeeForm } from "./employee-form";

interface EmployeeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pass an employee to edit it; omit to create a new one. */
  employee?: Employee;
}

export function EmployeeFormDialog({ open, onOpenChange, employee }: EmployeeFormDialogProps) {
  const createMutation = useCreateEmployee();
  const updateMutation = useUpdateEmployee();
  const isEdit = Boolean(employee);
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const focus = useRestoreFocus();

  async function handleSubmit(values: CreateEmployeeData, changedFields: (keyof CreateEmployeeData)[]) {
    if (!employee) {
      const created = await createMutation.mutateAsync(values);
      toast.success(`${created.firstName} ${created.lastName} was added`);
      onOpenChange(false);
      return;
    }

    // PATCH sends only what changed: smaller requests and no accidental overwrites.
    if (changedFields.length === 0) {
      toast.info("No changes to save");
      onOpenChange(false);
      return;
    }
    const patch: UpdateEmployeeInput = Object.fromEntries(changedFields.map((key) => [key, values[key]]));
    const updated = await updateMutation.mutateAsync({ id: employee.id, input: patch });
    toast.success(`${updated.firstName} ${updated.lastName} was updated`);
    onOpenChange(false);
  }

  return (
    // While saving, ignore Escape/outside clicks: otherwise a slow save could later close a NEWER dialog.
    <Dialog open={open} onOpenChange={(next) => !isSaving && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl" {...focus}>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit employee" : "Add employee"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? `Update ${employee?.firstName} ${employee?.lastName}'s details.`
              : "Fill in the details for the new team member."}
          </DialogDescription>
        </DialogHeader>
        {/* key: remount the form (fresh default values) whenever the target changes */}
        <EmployeeForm
          key={employee?.id ?? "new"}
          employee={employee}
          onSubmit={handleSubmit}
          onCancel={() => onOpenChange(false)}
          submitLabel={isEdit ? "Save changes" : "Add employee"}
        />
      </DialogContent>
    </Dialog>
  );
}
