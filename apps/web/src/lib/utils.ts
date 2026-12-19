import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind classes, letting later classes win (used by every shadcn/ui component). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
