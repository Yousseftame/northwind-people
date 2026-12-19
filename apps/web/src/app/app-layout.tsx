import { Building2, Users } from "lucide-react";
import { NavLink, Outlet } from "react-router";
import { UserMenu } from "@/features/auth/components/user-menu";
import { cn } from "@/lib/utils";

function Logo() {
  return (
    <div className="flex items-center gap-2 font-semibold">
      <div className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md text-sm">
        N
      </div>
      <span>Northwind People</span>
    </div>
  );
}

const navItemClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors",
    isActive
      ? "bg-secondary text-foreground"
      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
  );

export function AppLayout() {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[232px_1fr]">
      <a
        href="#main"
        className="focus:bg-background sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:p-2"
      >
        Skip to content
      </a>
      <aside className="bg-card hidden border-r md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:gap-6 md:p-4">
        <Logo />
        <nav aria-label="Main" className="flex flex-col gap-1">
          <NavLink to="/employees" className={navItemClass}>
            <Users className="size-4" aria-hidden /> Employees
          </NavLink>
          <span
            className="text-muted-foreground/60 flex cursor-not-allowed items-center gap-2 px-2.5 py-1.5 text-sm font-medium"
            title="Your Phase 10 challenge"
          >
            <Building2 className="size-4" aria-hidden /> Departments
            <span className="bg-muted ml-auto rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide">
              Soon
            </span>
          </span>
        </nav>
        <div className="mt-auto border-t pt-3">
          <UserMenu />
        </div>
      </aside>
      <header className="bg-card flex h-14 items-center justify-between border-b px-4 md:hidden">
        <Logo />
        <UserMenu compact />
      </header>
      <main id="main" className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-7xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
