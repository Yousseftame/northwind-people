import { createBrowserRouter, Navigate } from "react-router";
import { RequireAuth, RequireGuest } from "@/features/auth/components/require-auth";
import { EmployeeDetailsPage } from "@/pages/employee-details-page";
import { EmployeesPage } from "@/pages/employees-page";
import { LoginPage } from "@/pages/login-page";
import { NotFoundPage } from "@/pages/not-found-page";
import { AppLayout } from "./app-layout";

export const router = createBrowserRouter([
  // Public: only the login page. Signed-in users are sent on to the app.
  { element: <RequireGuest />, children: [{ path: "login", element: <LoginPage /> }] },
  // Private: everything else.
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Navigate to="/employees" replace /> },
          { path: "employees", element: <EmployeesPage /> },
          { path: "employees/:id", element: <EmployeeDetailsPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
