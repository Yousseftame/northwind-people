import { useRef } from "react";

/** If focus is inside a dropdown menu, the element to return to is the button that opened the menu. */
function focusOrigin(element: Element | null): HTMLElement | null {
  if (!(element instanceof HTMLElement)) return null;
  const menu = element.closest<HTMLElement>('[role="menu"]');
  if (menu?.id) {
    const trigger = document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(menu.id)}"]`);
    if (trigger) return trigger;
  }
  return element;
}

/**
 * Our dialogs are opened from code (not from a Radix <Trigger>), so Radix doesn't know where focus
 * came from. Remember the opener when the dialog opens and return focus there on close.
 * If that element is gone (e.g. its table row was deleted), fall back to the page heading.
 */
export function useRestoreFocus() {
  const previous = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      previous.current = focusOrigin(document.activeElement);
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      const target = previous.current?.isConnected
        ? previous.current
        : document.querySelector<HTMLElement>("main h1");
      target?.focus();
    },
  };
}
