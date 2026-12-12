import { OperatorProvider } from "./components/OperatorProvider";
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
      { index: true, element: <CashierPage /> },
      { path: "clientes", element: <CustomersPage /> },
      { path: "clientes/:id", element: <CustomerDetailPage /> },
      { path: "movimientos", element: <LedgerPage /> },
      { path: "panel", element: <DashboardPage /> },
      { path: "importar", element: <ImportsPage /> },
      { path: "auditoria", element: <AuditPage /> },
      { path: "ajustes", element: <SettingsPage /> },
      { path: "ticket/:id", element: <ReceiptPage /> },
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
