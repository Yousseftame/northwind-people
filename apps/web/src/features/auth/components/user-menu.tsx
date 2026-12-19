import { ChevronsUpDown, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useLogout, useUser } from "../hooks/use-auth";

const ROLE_LABELS = { ADMIN: "Admin", VIEWER: "Viewer" } as const;

function nameInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const user = useUser();
  const logout = useLogout();

  const signOut = () =>
    logout.mutate(undefined, {
      // Be honest: the session still works on the server, so the user is still signed in.
      onError: () =>
        toast.error("Couldn't sign out", {
          description: "The server could not be reached, so you are still signed in.",
          action: { label: "Try again", onClick: signOut },
        }),
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn("h-auto gap-2 px-2 py-1.5", compact ? "" : "w-full justify-start")}
          aria-label={`Account menu for ${user.name}`}
          disabled={logout.isPending}
        >
          <span
            className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
            aria-hidden
          >
            {logout.isPending ? <Loader2 className="size-4 animate-spin" /> : nameInitials(user.name)}
          </span>
          {!compact && (
            <>
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-medium">{user.name}</span>
                <span className="text-muted-foreground block truncate text-xs">{ROLE_LABELS[user.role]}</span>
              </span>
              <ChevronsUpDown className="text-muted-foreground size-4" aria-hidden />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={compact ? "end" : "start"}
        side={compact ? "bottom" : "top"}
        className="w-60"
      >
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-sm font-medium">{user.name}</span>
          <span className="text-muted-foreground block truncate text-xs">{user.email}</span>
          <span className="text-muted-foreground block text-xs">Role: {ROLE_LABELS[user.role]}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={signOut}>
          <LogOut aria-hidden /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
