import { UsersPage } from "./features/users/UsersPage";
import { OperatorProvider, Permit } from "./components/OperatorProvider";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link, RouterProvider, createHashRouter } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ToastProvider } from "./components/Toast";
import { AuditPage } from "./features/audit/AuditPage";
import { CashierPage } from "./features/cashier/CashierPage";
import { CustomerDetailPage } from "./features/customers/CustomerDetailPage";
import { CustomersPage } from "./features/customers/CustomersPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { ImportsPage } from "./features/imports/ImportsPage";
import { LedgerPage } from "./features/ledger/LedgerPage";
import { ReceiptPage } from "./features/ledger/ReceiptPage";
import { SettingsPage } from "./features/settings/SettingsPage";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 5_000 },
  },
});

export function NotFound() {
  return (
    <section className="view-heading">
      <h1>Esta página no existe.</h1>
      <p>
        <Link to="/">Volver a la caja</Link>
      </p>
    </section>
  );
}

// Router de datos con hash: los enlaces profundos funcionan sin rutas de fallback en el servidor
// y los enlaces pueden usar View Transitions (prop `viewTransition`).
const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Permit permission="WRITE"><CashierPage /></Permit> },
      { path: "clientes", element: <Permit permission="READ"><CustomersPage /></Permit> },
      { path: "clientes/:id", element: <Permit permission="READ"><CustomerDetailPage /></Permit> },
      { path: "movimientos", element: <Permit permission="READ"><LedgerPage /></Permit> },
      { path: "panel", element: <Permit permission="READ"><DashboardPage /></Permit> },
      { path: "importar", element: <Permit permission="IMPORT"><ImportsPage /></Permit> },
      { path: "auditoria", element: <Permit permission="AUDIT"><AuditPage /></Permit> },
      { path: "ajustes", element: <Permit permission="SETTINGS"><SettingsPage /></Permit> },
      { path: "ticket/:id", element: <Permit permission="READ"><ReceiptPage /></Permit> },
      { path: "usuarios", element: <Permit permission="USERS_MANAGE"><UsersPage /></Permit> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <OperatorProvider>
          <RouterProvider router={router} />
        </OperatorProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
