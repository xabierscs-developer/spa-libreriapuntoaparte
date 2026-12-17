import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { friendly, libreriaApi } from "../api/client";
import type { LedgerEntry } from "../api/types";
import { formatDateTime, madridDay } from "../lib/format";
import { useToast } from "./Toast";

/** Edita el día en la misma celda; la API conserva la hora de Madrid. */
export function LedgerDateCell({ entry, disabled }: { entry: LedgerEntry; disabled: boolean }) {
  const [editing, setEditing] = useState(false);
  const original = madridDay(entry.createdAt);
  const [date, setDate] = useState(original);
  const cancelled = useRef(false);
  const qc = useQueryClient();
  const { notify } = useToast();
  const change = useMutation({
    mutationFn: () => libreriaApi.movementManagement.correctMovementDate({
      id: entry.id, movementDateInput: { date },
    }),
    onSuccess: () => {
      setEditing(false);
      qc.invalidateQueries();
      notify("Fecha actualizada. Historial y saldos recalculados.");
    },
    onError: (e) => notify(friendly(e), "error"),
  });

  function save() {
    if (cancelled.current || change.isPending) return;
    if (date === original) { setEditing(false); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setDate(original);
      setEditing(false);
      return;
    }
    change.mutate();
  }

  if (!editing) return (
    <button type="button" className="link-btn" disabled={disabled}
      aria-label={`Cambiar fecha del movimiento ${entry.id}`}
      title="Cambiar día (se conserva la hora)"
      onClick={() => { cancelled.current = false; setDate(original); setEditing(true); }}>
      {formatDateTime(entry.createdAt)}
    </button>
  );
  return (
    <input type="date" aria-label={`Fecha del movimiento ${entry.id}`}
      title="Enter para guardar, Escape para cancelar. Se conserva la hora."
      aria-busy={change.isPending}
      autoFocus required value={date} disabled={change.isPending}
      onChange={(e) => setDate(e.target.value)} onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
        if (e.key === "Escape") {
          e.preventDefault(); cancelled.current = true; setDate(original); setEditing(false);
        }
      }} />
  );
}
