import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDialog } from "../../src/components/ConfirmDialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
});

const details = [{ label: "Cliente", value: "Ana" }, { label: "Saldo actual", value: "-75,00 €" }];

it("muestra el contexto, enfoca cancelar y no ejecuta la acción al cancelar", async () => {
  const onConfirm = vi.fn(), onClose = vi.fn();
  render(<ConfirmDialog title="¿Borrar este cliente?" description="Revisa el cliente y sus movimientos." details={details}
    danger warning="Esta acción no se puede deshacer." confirmLabel="Borrar cliente" onConfirm={onConfirm} onClose={onClose} />);
  expect(screen.getByRole("dialog", { name: "¿Borrar este cliente?" })).toHaveTextContent("Ana");
  expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(onConfirm).not.toHaveBeenCalled();
});

it("bloquea el doble envío y Escape mientras se guarda", async () => {
  let finish!: () => void;
  const onConfirm = vi.fn(() => new Promise<void>((resolve) => { finish = resolve; })), onClose = vi.fn();
  render(<ConfirmDialog title="Guardar cambio" description="Se recalculará el saldo." details={details}
    confirmLabel="Guardar" onConfirm={onConfirm} onClose={onClose} />);
  await userEvent.dblClick(screen.getByRole("button", { name: "Guardar" }));
  expect(onConfirm).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
  fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => finish());
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

it("conserva el diálogo y permite reintentar si la acción falla", async () => {
  const onConfirm = vi.fn().mockRejectedValueOnce(new Error("No se pudo guardar")).mockResolvedValueOnce(undefined), onClose = vi.fn();
  render(<ConfirmDialog title="Guardar cambio" description="Se recalculará el saldo." details={details}
    confirmLabel="Guardar" onConfirm={onConfirm} onClose={onClose} />);
  await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
  expect(onConfirm).toHaveBeenCalledTimes(2);
  expect(onClose).toHaveBeenCalledOnce();
});
