import { LedgerDateCell } from "./LedgerDateCell";
import { ConfirmDialog } from "./ConfirmDialog";
import { Icon } from "./Icon";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { libreriaApi, friendly } from "../api/client";
import type { LedgerEntry, MovementTypeInput } from "../api/types";
import { formatDateTime, TYPE_LABELS } from "../lib/format";
import { formatCents } from "../lib/money";
import { useToast } from "./Toast";
import { EmptyState } from "./States";

export function LedgerTable({
  entries,
  showCustomer,
}: {
  entries: LedgerEntry[];
  showCustomer?: boolean;
}) {
  const [confirmation, setConfirmation] = useState<{ entry: LedgerEntry; type?: MovementTypeInput["type"] } | null>(null);
  const qc = useQueryClient();
  const { notify } = useToast();
  const change = useMutation({
    mutationFn: async ({ entry, type }: { entry: LedgerEntry; type?: MovementTypeInput["type"] }) => {
      if (type) await libreriaApi.movementManagement.correctMovementType({ id: entry.id, movementTypeInput: { type } });
      else await libreriaApi.movementManagement.deleteMovement({ id: entry.id });
    },
    onSuccess: (_result, variables) => { qc.invalidateQueries(); notify(variables.type ? "Tipo de movimiento actualizado. Saldo recalculado." : "Movimiento borrado. Saldo recalculado."); },
    onError: (e) => notify(friendly(e), "error"),
  });
  const reversed = new Set(
    entries.filter((e) => e.reversesEntryId).map((e) => e.reversesEntryId),
  );

  if (entries.length === 0)
    return (
      <EmptyState title="No hay movimientos" icon="ledger">
        Prueba con otros filtros o registra una operación en la caja.
      </EmptyState>
    );
  return (
    <>
      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Tabla de movimientos"
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              {showCustomer && <th scope="col">Cliente</th>}
              <th scope="col">Tipo</th>
              <th scope="col" className="r">
                Importe
              </th>
              <th scope="col" className="r">
                Saldo
              </th>
              <th scope="col">Nota</th>
              <th scope="col">Usuario</th>
              <th scope="col">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => {
              const isReversed = reversed.has(e.id);
              return (
                <tr key={e.id} className={isReversed ? "struck" : undefined}>
                  <td><LedgerDateCell key={`${e.id}-${e.createdAt}`} entry={e} disabled={e.type === "REVERSAL" || isReversed || change.isPending} /></td>
                  {showCustomer && (
                    <td>
                      <Link to={`/clientes/${e.customerId}`}>
                        {e.customerName && <>{e.customerName} </>}
                        <small className="muted">#{e.customerId}</small>
                      </Link>
                    </td>
                  )}
                  <td>
                    {e.type !== "REVERSAL" && !isReversed ? (
                      <select className={`badge type-select ${e.type.toLowerCase()}`} aria-label={`Cambiar tipo del movimiento ${e.id}`} value={e.type} disabled={change.isPending}
                        onChange={(event) => setConfirmation({ entry: e, type: event.target.value as MovementTypeInput["type"] })}>
                        {Object.entries(TYPE_LABELS).filter(([type]) => type !== "REVERSAL").map(([type, label]) => <option key={type} value={type}>{label}</option>)}
                      </select>
                    ) : <span className={`badge ${e.type.toLowerCase()}`}>{TYPE_LABELS[e.type]}</span>}
                    {e.source === "IMPORT" && (
                      <span className="badge">Importado</span>
                    )}
                    {isReversed && <span className="badge">Anulado</span>}
                  </td>
                  <td className={`r num ${e.amountCents < 0 ? "neg" : "pos"}`}>
                    {e.amountCents > 0 ? "+" : ""}
                    {formatCents(e.amountCents)}
                  </td>
                  <td className={`r num ${e.balanceAfterCents < 0 ? "neg" : ""}`}>{formatCents(e.balanceAfterCents)}</td>
                  <td>{e.note ?? ""}</td>
                  <td>{e.actor}</td>
                  <td className="row-actions">
                    <Link to={`/ticket/${e.id}`} className="link-btn" viewTransition>
                      Ticket
                    </Link>
                    <button type="button" className="link-btn danger-text" aria-label={`Borrar movimiento ${e.id}`}
                      title={e.type === "REVERSAL" || isReversed ? "Movimiento vinculado a una anulación" : "Borrar movimiento"}
                      disabled={change.isPending || e.type === "REVERSAL" || isReversed}
                      onClick={() => setConfirmation({ entry: e })}><Icon name="trash" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {confirmation && <ConfirmDialog
        title={confirmation.type ? "Cambiar tipo de movimiento" : "¿Borrar este movimiento?"}
        description={confirmation.type ? "Revisa el cambio. El saldo del cliente se recalculará al guardarlo." : "Se eliminará este movimiento y se recalculará el saldo del cliente."}
        details={[
          { label: "Movimiento", value: `#${confirmation.entry.id} · ${formatDateTime(confirmation.entry.createdAt)}` },
          { label: "Importe", value: formatCents(Math.abs(confirmation.entry.amountCents)) },
          { label: "Tipo actual", value: <span className={`badge ${confirmation.entry.type.toLowerCase()}`}>{TYPE_LABELS[confirmation.entry.type]}</span> },
          ...(confirmation.type ? [{ label: "Nuevo tipo", value: <span className={`badge ${confirmation.type.toLowerCase()}`}>{TYPE_LABELS[confirmation.type]}</span> }] : []),
        ]}
        danger={!confirmation.type} warning={confirmation.type ? undefined : "Esta acción no se puede deshacer."}
        confirmLabel={confirmation.type ? "Guardar cambio" : "Borrar movimiento"}
        pendingLabel={confirmation.type ? "Guardando…" : "Borrando…"}
        onConfirm={() => change.mutateAsync(confirmation)} onClose={() => setConfirmation(null)} />}

    </>
  );
}
