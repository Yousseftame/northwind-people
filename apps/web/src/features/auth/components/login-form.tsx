import { loginSchema, type Login, type LoginInput } from "@ems/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api-client";

interface LoginFormProps {
  onSubmit: (values: Login) => Promise<unknown>;
  /** Shown above the form, e.g. "Your session expired". */
  notice?: string;
}

/** Turn a failed login into one sentence the user can act on. */
function loginErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    if (error.code === "INVALID_CREDENTIALS") return "Incorrect email or password.";
    if (error.code === "TOO_MANY_REQUESTS") return error.message;
    if (error.code === "NETWORK_ERROR") return error.message;
  }
  return "Something went wrong. Please try again.";
}

export function LoginForm({ onSubmit, notice }: LoginFormProps) {
  const ids = { email: useId(), password: useId(), alert: useId() };
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput, unknown, Login>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onSubmit",
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      setFormError(loginErrorMessage(error));
      // Wrong password is the common case: clear it and put the cursor back, keep the email.
      if (isApiError(error) && error.code === "INVALID_CREDENTIALS") {
        setValue("password", "");
        setFocus("password");
      }
    }
  });

  const message = formError ?? notice;
  return (
    <form
      onSubmit={submit}
      noValidate
      className="space-y-4"
      aria-describedby={message ? ids.alert : undefined}
    >
      {message && (
        <div
          id={ids.alert}
          role={formError ? "alert" : "status"}
          className={
            formError
              ? "border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-2 rounded-md border p-3 text-sm"
              : "bg-muted text-foreground flex items-start gap-2 rounded-md border p-3 text-sm"
          }
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{message}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={ids.email}>Email</Label>
        <Input
          id={ids.email}
          type="email"
          autoComplete="username"
          inputMode="email"
          autoFocus
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? `${ids.email}-error` : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p id={`${ids.email}-error`} className="text-destructive text-xs">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={ids.password}>Password</Label>
        <div className="relative">
          <Input
            id={ids.password}
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            className="pr-10"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? `${ids.password}-error` : undefined}
            {...register("password")}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground absolute top-1/2 right-1 -translate-y-1/2"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            aria-controls={ids.password}
          >
            {showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          </Button>
        </div>
        {errors.password && (
          <p id={`${ids.password}-error`} className="text-destructive text-xs">
            {errors.password.message}
          </p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
