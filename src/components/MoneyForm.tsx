import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { libreriaApi, friendly } from "../api/client";
import type { LedgerEntry } from "../api/types";
import { useIdempotencyKey } from "../hooks/useIdempotencyKey";
import { todayIso } from "../lib/format";
import { formatCents } from "../lib/money";
import { MoneyInput } from "./MoneyInput";
import { useToast } from "./Toast";

export type Op = "topups" | "spends" | "refunds" | "adjustments";

export const OP_INFO: Record<
  Op,
  {
    title: string;
    verb: string;
    noteRequired: boolean;
    signed?: boolean;
  }
> = {
  topups: {
    title: "Ingreso",
    verb: "Ingresar",
    noteRequired: false,
  },
  spends: { title: "Gasto", verb: "Cobrar", noteRequired: false },
  refunds: {
    title: "Devolución de saldo",
    verb: "Devolver",
    noteRequired: true,
  },
  adjustments: {
    title: "Ajuste manual",
    verb: "Aplicar ajuste",
    noteRequired: true,
    signed: true,
  },
};

const QUICK = [100, 200, 500, 1000, 2000];

interface Props {
  customerId: number;
  op: Op;
  quick?: boolean;
  onDone?: (entry: LedgerEntry) => void;
}

/**
 * Formulario de una operación de dinero. Protecciones de mostrador:
 *  - botón deshabilitado mientras se envía (doble clic)
 *  - Idempotency-Key estable entre reintentos y renovada tras éxito
 */
export function MoneyForm({ customerId, op, quick, onDone }: Props) {
  const info = OP_INFO[op];
  const [cents, setCents] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayIso);
  const key = useIdempotencyKey();
  const qc = useQueryClient();
  const { notify } = useToast();

  const send = () => {
    if (cents === null) throw new Error("Indica un importe");
    return libreriaApi.movementManagement.createDatedMovement({
      id: customerId, idempotencyKey: key.get(), datedMovementInput: {
        type: ({ topups: "TOPUP", spends: "SPEND", refunds: "REFUND", adjustments: "ADJUST" } as const)[op],
        amountCents: cents, note: note.trim(), date: date === todayIso() ? undefined : date,
      },
    });
  };

  const m = useMutation({
    mutationFn: send,
    onSuccess: async (entry) => {
      key.rotate();
      setCents(null);
      setNote("");
      for (const k of [
        "customer",
        "customers",
        "ledger",
        "suggest",
        "dashboard",
      ])
        qc.invalidateQueries({ queryKey: [k] });
      notify(
        `${info.title} ${op === "refunds" ? "registrada" : "registrado"}. Saldo actualizado.`,
      );
      onDone?.(entry);
    },
    onError: (e) => notify(friendly(e), "error"),
  });

  const valid =
    !!date && cents !== null &&
    (info.signed ? cents !== 0 : cents > 0) &&
    (!info.noteRequired || note.trim().length > 0);

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !m.isPending) m.mutate();
      }}
    >
      <div className="field"><label htmlFor={`date-${op}`}>Fecha</label><input id={`date-${op}`} type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <MoneyInput
        label={info.signed ? "Importe (negativo resta)" : "Importe"}
        valueCents={cents}
        onChangeCents={setCents}
        allowNegative={!!info.signed}
        autoFocus={op === "spends" || op === "topups"}
      />
      {quick && (
        <div className="chips" role="group" aria-label="Importes rápidos">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              className="chip"
              onClick={() => setCents((cents ?? 0) + q)}
            >
              +{formatCents(q)}
            </button>
          ))}
          <button type="button" className="chip" onClick={() => setCents(null)}>
            Borrar
          </button>
        </div>
      )}
      <div className="field">
        <label htmlFor={`note-${op}`}>
          {info.noteRequired ? "Motivo (obligatorio)" : "Nota (opcional)"}
        </label>
        <input
          id={`note-${op}`}
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <button
        className={`btn ${op === "spends" ? "primary" : "secondary-strong"}`}
        type="submit"
        disabled={!valid || m.isPending}
      >
        {m.isPending
          ? "Enviando…"
          : `${info.verb}${cents ? " " + formatCents(Math.abs(cents)) : ""}`}
      </button>
    </form>
  );
}
