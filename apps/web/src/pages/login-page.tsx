import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";
import { useInitialSignOutReason, useLogin } from "@/features/auth/hooks/use-auth";

export function LoginPage() {
  const login = useLogin();
  const signOutReason = useInitialSignOutReason();
  // No navigate() here: once the user is in the cache, <RequireGuest> sends them to ?redirect=… (validated).
  return (
    <main className="bg-background flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center justify-center gap-2 font-semibold">
          <div className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-md">
            N
          </div>
          <span className="text-lg">Northwind People</span>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>
              <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
            </CardTitle>
            <CardDescription>Use the work account your administrator created for you.</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm
              onSubmit={(values) => login.mutateAsync(values)}
              notice={
                signOutReason === "expired" ? "Your session has ended. Please sign in again." : undefined
              }
            />
          </CardContent>
        </Card>
        <p className="text-muted-foreground text-center text-xs">
          No account? Ask an administrator. There is no public sign-up for HR data.
        </p>
      </div>
    </main>
  );
}
