import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";

/**
 * Debounced search: typing updates the input instantly, but the URL (and therefore the API request)
 * only changes 300 ms after the user stops typing. "ahmed" = 1 request instead of 5.
 */
export function SearchInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  const timer = useRef<number | undefined>(undefined);
  // Always call the LATEST onChange when the timer fires, never one captured 300 ms ago.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // If the URL changes from outside (e.g. "Clear filters"), show the new value.
  // Adjusting state during render is the React-recommended way to sync from props.
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value);
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function handleChange(next: string) {
    setDraft(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => onChangeRef.current(next.trim()), 300);
  }

  function clear() {
    window.clearTimeout(timer.current);
    setDraft("");
    onChange("");
  }

  return (
    <div className="relative w-full sm:max-w-xs">
      <Search
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
        aria-hidden
      />
      <Input
        type="search"
        value={draft}
        onChange={(event) => handleChange(event.target.value)}
        placeholder="Search name or email…"
        aria-label="Search employees by name or email"
        className="pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
        maxLength={100}
      />
      {draft && (
        <button
          type="button"
          onClick={clear}
          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5"
          aria-label="Clear search"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
