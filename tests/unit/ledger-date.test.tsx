import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LedgerTable } from "../../src/components/LedgerTable";
import { ToastProvider } from "../../src/components/Toast";
import { MemoryRouter } from "react-router-dom";
import type { LedgerEntry } from "../../src/api/types";

const entry: LedgerEntry = {
  id: 12, customerId: 7, type: "TOPUP", amountCents: 500, balanceAfterCents: 500,
  source: "IMPORT", actor: "Erika", actorLogin: "erika",
  createdAt: "2026-12-16T23:38:00.000Z", idempotencyKey: "test",
};
function wrap(entries = [entry]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(qc, "invalidateQueries");
  render(<QueryClientProvider client={qc}><ToastProvider><MemoryRouter>
    <LedgerTable entries={entries} />
  </MemoryRouter></ToastProvider></QueryClientProvider>);
  return invalidate;
}
afterEach(() => vi.restoreAllMocks());

it("edita la fecha en la celda, usa Madrid y refresca las consultas al guardar", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(entry), {
    status: 200, headers: { "Content-Type": "application/json" },
  }));
  const invalidate = wrap();
  await userEvent.click(screen.getByRole("button", { name: "Cambiar fecha del movimiento 12" }));
  const input = screen.getByLabelText("Fecha del movimiento 12");
  expect(input).toHaveValue("2026-12-17");
  expect(input.closest("td")).not.toBeNull();
  fireEvent.change(input, { target: { value: "2026-12-15" } });
  await userEvent.keyboard("{Enter}");
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/v1/ledger/12/date");
  expect(init?.method).toBe("PATCH");
  expect(JSON.parse(init?.body as string)).toEqual({ date: "2026-12-15" });
  await waitFor(() => expect(invalidate).toHaveBeenCalled());
  expect(screen.queryByLabelText("Fecha del movimiento 12")).not.toBeInTheDocument();
});

it("Escape cancela y salir sin cambios no envía peticiones", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch");
  wrap();
  await userEvent.click(screen.getByRole("button", { name: "Cambiar fecha del movimiento 12" }));
  fireEvent.change(screen.getByLabelText("Fecha del movimiento 12"), { target: { value: "2025-01-01" } });
  await userEvent.keyboard("{Escape}");
  await userEvent.click(screen.getByRole("button", { name: "Cambiar fecha del movimiento 12" }));
  expect(screen.getByLabelText("Fecha del movimiento 12")).toHaveValue("2026-12-17");
  await userEvent.tab();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("permite reintentar un cambio tras un fallo de red", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("network"))
    .mockResolvedValueOnce(new Response(JSON.stringify(entry), { status: 200 }));
  wrap();
  await userEvent.click(screen.getByRole("button", { name: "Cambiar fecha del movimiento 12" }));
  const input = screen.getByLabelText("Fecha del movimiento 12");
  fireEvent.change(input, { target: { value: "2026-12-15" } });
  await userEvent.tab();
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("No se pudo conectar"));
  expect(input).toHaveValue("2026-12-15");
  await userEvent.click(input);
  await userEvent.keyboard("{Enter}");
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
});

it("bloquea la edición de movimientos vinculados a anulaciones", () => {
  wrap([entry, { ...entry, id: 13, type: "REVERSAL", reversesEntryId: 12 }]);
  expect(screen.getByRole("button", { name: "Cambiar fecha del movimiento 12" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cambiar fecha del movimiento 13" })).toBeDisabled();
});
