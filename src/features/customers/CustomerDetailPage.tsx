import { ConfirmDialog } from "../../components/ConfirmDialog";
import { CustomerPicker } from "../../components/CustomerPicker";
import type { Suggestion } from "../../api/types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { libreriaApi, friendly } from "../../api/client";
import { useCustomer, useLedger } from "../../api/hooks";
import { LedgerTable } from "../../components/LedgerTable";
import { MoneyForm, OP_INFO, type Op } from "../../components/MoneyForm";
import { useToast } from "../../components/Toast";
import { formatCents } from "../../lib/money";
import { Skeleton } from "../../components/States";
import { Pager } from "../../components/Pager";
import { CustomerForm } from "./CustomerForm";

const OPS: Op[] = ["topups", "spends"];

export function CustomerDetailPage() {
  const navigate = useNavigate();
  const [confirmation, setConfirmation] = useState<"delete" | "merge" | null>(null);
  const [destination, setDestination] = useState<Suggestion | null>(null);
  const id = Number(useParams().id);
  const { data: c, isLoading, error } = useCustomer(id);
  const [op, setOp] = useState<Op>("topups");
  const [page, setPage] = useState(0);
  const { data: ledger } = useLedger({ customerId: id, page, size: 20 });
  const [editing, setEditing] = useState(false);
  const qc = useQueryClient();
  const { notify } = useToast();

  const merge = useMutation({
    mutationFn: () => libreriaApi.movementManagement.mergeCustomers({ source: id, target: destination!.id }),
    onSuccess: () => { qc.invalidateQueries(); notify("Movimientos trasladados y cliente antiguo eliminado."); navigate(`/clientes/${destination!.id}`); setDestination(null); },
    onError: (e) => notify(friendly(e), "error"),
  });
  const remove = useMutation({
    mutationFn: () => libreriaApi.movementManagement.deleteCustomerPermanently({ id }),
    onSuccess: async () => {
      await qc.cancelQueries({ queryKey: ["customer", id] });
      qc.removeQueries({ queryKey: ["customer", id] });
      navigate("/clientes");
      qc.invalidateQueries({ predicate: (query) => !(query.queryKey[0] === "customer" && query.queryKey[1] === id) });
      notify("Cliente y movimientos eliminados.");
    },
    onError: (e) => notify(friendly(e), "error"),
  });
  const toggle = useMutation({
    mutationFn: (active: boolean) =>
      active ? libreriaApi.customers.reactivateCustomer({ id }) : libreriaApi.customers.deactivateCustomer({ id }),
    onSuccess: (r) => {
      if (!r) return;
      for (const k of ["customer", "customers", "suggest"])
        qc.invalidateQueries({ queryKey: [k] });
      notify(r.active ? "Cliente reactivado." : "Cliente dado de baja.");
    },
    onError: (e) => notify(friendly(e), "error"),
  });

  if (isLoading) return <Skeleton rows={6} label="Cargando cliente…" />;
  if (error || !c)
    return (
      <section className="view-heading">
        <h1>Cliente no encontrado</h1>
        <p>
          <Link to="/clientes">Volver a clientes</Link>
        </p>
      </section>
    );

  const pages = ledger ? Math.max(1, Math.ceil(ledger.total / ledger.size)) : 1;
  return (
    <div className="stack-lg">
      <section className="view-heading row-between">
        <div>
          <p className="muted">{c.code}</p>
          <h1>
            {c.name} {!c.active && <span className="badge">De baja</span>}
          </h1>
          <p className="muted">
            {[c.phone, c.document].filter(Boolean).join(" · ") ||
              "Sin teléfono ni documento"}
          </p>
        </div>
        <div className="balance-box">
          <p className="muted">Saldo</p>
          <p className={`balance ${c.balanceCents < 0 ? "neg" : ""}`} data-testid="balance">
            {formatCents(c.balanceCents)}
          </p>
        </div>
      </section>

      {c.active ? (
        <section className="panel" aria-labelledby="op-h">
          <h2 id="op-h">Operar</h2>
          <div
            className="segmented"
            role="radiogroup"
            aria-label="Tipo de operación"
          >
            {OPS.map((o) => (
              <button
                key={o}
                type="button"
                role="radio"
                aria-checked={op === o}
                className={op === o ? "on" : ""}
                onClick={() => setOp(o)}
              >
                {OP_INFO[o].title}
              </button>
            ))}
          </div>
          <MoneyForm key={op} customerId={c.id} op={op} onDone={() => setPage(0)} />
        </section>
      ) : (
        <div className="banner warn" role="note">
          Cliente de baja: solo consulta. Reactívalo para operar.
        </div>
      )}

      <section className="panel" aria-labelledby="data-h">
        <div className="row-between">
          <h2 id="data-h">Datos del cliente</h2>
          <div className="actions">
            <button
              type="button"
              className="btn secondary"
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? "Cerrar edición" : "Editar"}
            </button>
            <button type="button" className="btn danger" disabled={remove.isPending || merge.isPending || !ledger}
              onClick={() => setConfirmation("delete")}>Borrar cliente</button>
            <button
              type="button"
              className="btn secondary"
              disabled={toggle.isPending}
              onClick={() => toggle.mutate(!c.active)}
            >
              {c.active ? "Dar de baja" : "Reactivar"}
            </button>
          </div>
        </div>
        {editing ? (
          <CustomerForm
            key={c.version}
            customer={c}
            onSaved={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <dl className="details">
            <dt>Notas</dt>
            <dd>{c.notes || "—"}</dd>
          </dl>
        )}
      </section>

      <section className="panel stack" aria-labelledby="merge-h">
        <h2 id="merge-h">Fusionar con otro cliente</h2>
        <p>Este cliente se eliminará al trasladar todos sus movimientos al cliente elegido. Se conservarán los datos del destino.</p>
        <CustomerPicker onPick={setDestination} />
        {destination && <p>Origen: {c.name}. Destino: {destination.name}. Movimientos: {ledger?.total ?? "…"}. Saldo resultante: {formatCents(c.balanceCents + destination.balanceCents)}.</p>}
        <button className="btn danger" disabled={!destination || destination.id === id || merge.isPending || !ledger}
          onClick={() => setConfirmation("merge")}>Fusionar y eliminar origen</button>
      </section>
      <section aria-labelledby="hist-h">
        <h2 id="hist-h">Historial</h2>
        <LedgerTable entries={ledger?.items ?? []} />
        <Pager page={page} pages={pages} onPage={setPage} label="Paginación del historial" />
      </section>
      {confirmation === "delete" && <ConfirmDialog title="¿Borrar este cliente?"
        description="Se eliminarán el cliente y todos sus movimientos. Revisa los datos antes de continuar."
        details={[{ label: "Cliente", value: c.name }, { label: "Movimientos", value: ledger?.total ?? 0 }, { label: "Saldo actual", value: formatCents(c.balanceCents) }]}
        danger warning="Esta acción no se puede deshacer. Si necesitas conservar los movimientos, fusiona el cliente con otro."
        confirmLabel="Borrar cliente" pendingLabel="Borrando…" onConfirm={() => remove.mutateAsync()} onClose={() => setConfirmation(null)} />}
      {confirmation === "merge" && destination && <ConfirmDialog title="Fusionar clientes"
        description="Los movimientos se trasladarán al destino. Sus datos de contacto se conservarán."
        details={[{ label: "Cliente de origen", value: c.name }, { label: "Cliente de destino", value: destination.name },
          { label: "Movimientos a trasladar", value: ledger?.total ?? 0 }, { label: "Saldo resultante", value: formatCents(c.balanceCents + destination.balanceCents) }]}
        warning="Al finalizar, se eliminará el cliente de origen. Comprueba que el destino es correcto."
        confirmLabel="Fusionar clientes" pendingLabel="Fusionando…" onConfirm={() => merge.mutateAsync()} onClose={() => setConfirmation(null)} />}
    </div>
  );
}
