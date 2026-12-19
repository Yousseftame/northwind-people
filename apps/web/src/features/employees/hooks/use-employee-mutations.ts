import type { CreateEmployeeInput, UpdateEmployeeInput } from "@ems/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isApiError } from "@/lib/api-client";
import { createEmployee, deleteEmployee, updateEmployee } from "../api/employees.api";
import { employeeKeys } from "../api/employee-keys";

/*
 * All mutations are PESSIMISTIC: the UI waits for the server to confirm, then refreshes the cache.
 * For an HR tool, showing data the server rejected (e.g. a duplicate email) would be misleading.
 */

export function useCreateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEmployeeInput) => createEmployee(input),
    onSuccess: (employee) => {
      queryClient.setQueryData(employeeKeys.detail(employee.id), employee);
      // Lists and stats are now outdated → mark them stale; active ones refetch immediately.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: employeeKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: employeeKeys.stats() }),
      ]);
    },
  });
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateEmployeeInput }) => updateEmployee(id, input),
    onSuccess: (employee) => {
      queryClient.setQueryData(employeeKeys.detail(employee.id), employee);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: employeeKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: employeeKeys.stats() }),
      ]);
    },
  });
}

export function useDeleteEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    // DELETE is idempotent: if someone else already deleted the employee (404), the goal is reached.
    // Treating that as success means the cache cleanup below runs in both cases.
    mutationFn: async (id: string): Promise<{ alreadyDeleted: boolean }> => {
      try {
        await deleteEmployee(id);
        return { alreadyDeleted: false };
      } catch (error) {
        if (isApiError(error) && error.status === 404) return { alreadyDeleted: true };
        throw error;
      }
    },
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: employeeKeys.detail(id) });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: employeeKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: employeeKeys.stats() }),
      ]);
    },
  });
}
