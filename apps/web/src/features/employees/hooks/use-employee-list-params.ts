import type { ListEmployeesQuery } from "@ems/contracts";
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { applyListParamsChange, parseListParams, serializeListParams } from "./list-params";

export function useEmployeeListParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useMemo(() => parseListParams(searchParams), [searchParams]);
  // Bumped on every reset. The search box uses it as its React `key`, so a reset remounts it:
  // the typed text is cleared AND any pending debounce timer is cancelled.
  const [resetVersion, setResetVersion] = useState(0);

  const setParams = useCallback(
    (change: Partial<ListEmployeesQuery>, options?: { replace?: boolean }) => {
      setSearchParams(
        (previous) => serializeListParams(applyListParamsChange(parseListParams(previous), change)),
        { replace: options?.replace ?? false },
      );
    },
    [setSearchParams],
  );

  const resetFilters = useCallback(() => {
    setResetVersion((version) => version + 1);
    setSearchParams((previous) => {
      const current = parseListParams(previous);
      return serializeListParams({
        ...current,
        page: 1,
        search: undefined,
        departmentId: undefined,
        status: undefined,
      });
    });
  }, [setSearchParams]);

  return { params, setParams, resetFilters, resetVersion };
}
