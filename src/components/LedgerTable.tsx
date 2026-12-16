import { Icon } from "./Icon";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { libreriaApi, management, friendly } from "../api/client";
import type { LedgerEntry } from "../api/types";
import { useIdempotencyKey } from "../hooks/useIdempotencyKey";
import { formatDateTime, TYPE_LABELS } from "../lib/format";
import { formatCents } from "../lib/money";
import { useToast } from "./Toast";
import { EmptyState } from "./States";

function ReverseDialog({
  entry,
  onClose,
}: {
  entry: LedgerEntry;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const key = useIdempotencyKey();
  const qc = useQueryClient();
  const { notify } = useToast();

  useEffect(() => {
    ref.current?.showModal?.();
  }, []);

  const m = useMutation({
    mutationFn: () =>
      libreriaApi.ledger.reverseEntry({ entryId: entry.id, reasonInput: { reason: reason.trim() }, idempotencyKey: key.get() }),
    onSuccess: (r) => {
      if (!r) return;
      for (const k of [
        "customer",
        "customers",
        "ledger",
        "suggest",
        "dashboard",
      ])
        qc.invalidateQueries({ queryKey: [k] });
      notify(`Movimiento anulado. Saldo: ${formatCents(r.balanceAfterCents)}`);
      onClose();
    },
    onMutate: () => setError(null),
    onError: (e) => { setError(friendly(e)); notify(friendly(e), "error"); },
  });

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="rev-title"
      onCancel={(e) => (e.preventDefault(), onClose())}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (reason.trim() && !m.isPending) m.mutate();
        }}
      >
        <h2 id="rev-title">Anular movimiento #{entry.id}</h2>
        <p>
          {TYPE_LABELS[entry.type]} de{" "}
          <strong className="num">
            {formatCents(Math.abs(entry.amountCents))}
          </strong>{" "}
          del {formatDateTime(entry.createdAt)}. Se creará un contramovimiento;
          el original no se borra.
        </p>
        <div className="field">
          <label htmlFor="rev-reason">Motivo (obligatorio)</label>
          <input
            id="rev-reason"
            autoFocus
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            className="btn danger"
            disabled={!reason.trim() || m.isPending}
          >
            {m.isPending ? "Anulando…" : "Anular"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function LedgerTable({
  entries,
  showCustomer,
  canReverse = true,
  canDelete = false,
}: {
  entries: LedgerEntry[];
  showCustomer?: boolean;
  canReverse?: boolean;
  canDelete?: boolean;
}) {
  const [target, setTarget] = useState<LedgerEntry | null>(null);
  const qc = useQueryClient();
  const { notify } = useToast();
  const change = useMutation({
    mutationFn: ({ entry, type }: { entry: LedgerEntry; type?: string }) => type
      ? management(`/ledger/${entry.id}/type`, "PATCH", { type })
      : management(`/ledger/${entry.id}`, "DELETE"),
    onSuccess: () => { qc.invalidateQueries(); notify("Movimiento actualizado. Saldos recalculados."); },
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
                  <td>{formatDateTime(e.createdAt)}</td>
                  {showCustomer && (
                    <td>
                      <Link to={`/clientes/${e.customerId}`}>
                        #{e.customerId}
                      </Link>
                    </td>
                  )}
                  <td>
                    {e.type !== "REVERSAL" && !isReversed ? (
                      <select className={`badge type-select ${e.type.toLowerCase()}`} aria-label={`Cambiar tipo del movimiento ${e.id}`} value={e.type} disabled={change.isPending}
                        onChange={(event) => { if (window.confirm("¿Cambiar el tipo y recalcular el saldo?")) change.mutate({ entry: e, type: event.target.value }); }}>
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
                    {e.type !== "REVERSAL" && !isReversed && <>
                      {canDelete && <button className="link-btn danger-text" aria-label={`Borrar movimiento ${e.id}`} title="Borrar movimiento" disabled={change.isPending}
                        onClick={() => { if (window.confirm("¿Borrar este movimiento definitivamente y recalcular el saldo?")) change.mutate({ entry: e }); }}><Icon name="trash" /></button>}
                    </>}

                    <Link to={`/ticket/${e.id}`} className="link-btn" viewTransition>
                      Ticket
                    </Link>
                    {canReverse && e.type !== "REVERSAL" && !isReversed && (
                      <button
                        type="button"
                        className="link-btn danger-text"
                        onClick={() => setTarget(e)}
                      >
                        Anular
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {target && (
        <ReverseDialog entry={target} onClose={() => setTarget(null)} />
      )}
    </>
  );
}
