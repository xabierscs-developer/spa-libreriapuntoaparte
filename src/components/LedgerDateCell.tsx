import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { libreriaApi } from "../api/client";
import type { LedgerEntry } from "../api/types";
import { formatDate, formatDateTime, madridDay } from "../lib/format";
import { ConfirmDialog } from "./ConfirmDialog";
import { useToast } from "./Toast";

/** Edita el día en la misma celda; la API conserva la hora de Madrid. */
export function LedgerDateCell({ entry, disabled }: { entry: LedgerEntry; disabled: boolean }) {
  const [editing, setEditing] = useState(false);
  const original = madridDay(entry.createdAt);
  const [date, setDate] = useState(original);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const cancelled = useRef(false);
  const qc = useQueryClient();
  const { notify } = useToast();
  const change = useMutation({
    mutationFn: (date: string) => libreriaApi.movementManagement.correctMovementDate({
      id: entry.id, movementDateInput: { date },
    }),
    onSuccess: () => {
      qc.invalidateQueries();
      notify("Fecha actualizada. Historial y saldos recalculados.");
    },
  });

  function review() {
    if (cancelled.current) return;
    setEditing(false);
    if (date !== original && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setConfirmation(date);
    }
  }

  if (!editing) return (
    <>
      <button type="button" className="link-btn" disabled={disabled}
        autoFocus={confirmation !== null}
        aria-label={`Cambiar fecha del movimiento ${entry.id}`}
        title="Cambiar día (se conserva la hora)"
        onClick={() => { cancelled.current = false; setDate(original); setEditing(true); }}>
        {formatDateTime(entry.createdAt)}
      </button>
      {confirmation && <ConfirmDialog
        title="Cambiar fecha del movimiento"
        description="Se conservará la hora del movimiento y se recalcularán los saldos."
        details={[
          { label: "Movimiento", value: `#${entry.id}` },
          { label: "Fecha actual", value: formatDate(entry.createdAt) },
          { label: "Nueva fecha", value: formatDate(confirmation) },
        ]}
        confirmLabel="Guardar cambio"
        onConfirm={() => change.mutateAsync(confirmation)}
        onClose={() => setConfirmation(null)}
      />}
    </>
  );
  return (
    <input type="date" aria-label={`Fecha del movimiento ${entry.id}`}
      title="Enter para revisar el cambio, Escape para cancelar. Se conserva la hora."
      autoFocus required value={date}
      onChange={(e) => setDate(e.target.value)} onBlur={review}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
        if (e.key === "Escape") {
          e.preventDefault(); cancelled.current = true; setDate(original); setEditing(false);
        }
      }} />
  );
}
