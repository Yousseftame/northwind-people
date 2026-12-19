import type { Employee } from "@ems/contracts";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useRestoreFocus } from "@/hooks/use-restore-focus";
import { useDeleteEmployee } from "../hooks/use-employee-mutations";

export function DeleteEmployeeDialog({
  employee,
  onOpenChange,
  onDeleted,
}: {
  employee: Employee | null;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const deleteMutation = useDeleteEmployee();
  const focus = useRestoreFocus();
  const name = employee ? `${employee.firstName} ${employee.lastName}` : "";

  async function handleDelete() {
    if (!employee) return;
    try {
      const { alreadyDeleted } = await deleteMutation.mutateAsync(employee.id);
      toast[alreadyDeleted ? "info" : "success"](
        alreadyDeleted ? `${name} had already been deleted` : `${name} was deleted`,
      );
      onOpenChange(false);
      onDeleted?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the employee");
    }
  }

  return (
    <AlertDialog
      open={employee !== null}
      // While the request is in flight, Escape/outside clicks must not close (and later re-close) the dialog.
      onOpenChange={(open) => !deleteMutation.isPending && onOpenChange(open)}
    >
      <AlertDialogContent {...focus}>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the employee record. This cannot be undone. To keep their history, set
            their status to <strong>Terminated</strong> instead.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
          {/* A plain Button (not AlertDialogAction) so the dialog stays open until the server confirms. */}
          <Button variant="destructive" onClick={handleDelete} disabled={deleteMutation.isPending}>
            {deleteMutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Delete employee
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
