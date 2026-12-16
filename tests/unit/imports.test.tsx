import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "../../src/components/Toast";
import { ImportsPage } from "../../src/features/imports/ImportsPage";

afterEach(() => vi.restoreAllMocks());

it("envía el historial como un tipo distinto y muestra el efecto del lote validado", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(new Response(JSON.stringify({
      id: "history-job",
      kind: "MOVEMENTS",
      fileName: "historial.csv",
      preserveBalance: true,
      status: "VALIDATED",
      totalRows: 1,
      okRows: 1,
      errorRows: 0,
      errors: [],
      sample: [],
    }), { status: 201, headers: { "Content-Type": "application/json" } })),
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider><ImportsPage /></ToastProvider>
    </QueryClientProvider>,
  );

  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText("Qué quieres importar"), "MOVEMENTS");
  await user.click(screen.getByRole("checkbox", { name: /incluidos en el saldo actual/ }));
  await user.upload(screen.getByLabelText(/Fichero/), new File(["columnas"], "historial.csv", { type: "text/csv" }));
  await user.click(screen.getByRole("button", { name: "Subir y validar" }));

  await screen.findByText(/cada cliente conservará su saldo actual/);
  const [, request] = fetchMock.mock.calls[0];
  expect((request?.body as FormData).get("kind")).toBe("MOVEMENT_HISTORY");
});
