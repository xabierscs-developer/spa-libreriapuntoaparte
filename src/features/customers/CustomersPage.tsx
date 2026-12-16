import { useCan } from "../../components/OperatorProvider";
import type { ListCustomersRequest } from "../../generated/app-hub";
import { DownloadLink } from "../../components/DownloadLink";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { libreriaApi } from "../../api/client";
import { formatDate } from "../../lib/format";
import { formatCents } from "../../lib/money";
import { EmptyState, ErrorState, Skeleton } from "../../components/States";
import { Pager } from "../../components/Pager";
import { CustomerForm } from "./CustomerForm";

export function CustomersPage() {
  const canWrite = useCan("WRITE");
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const [creating, setCreating] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);

  const q = sp.get("q") ?? "";
  const filter = sp.get("filter") ?? "active";
  const sort = sp.get("sort") ?? "name";
  const page = Number(sp.get("page") ?? 0);

  const params: ListCustomersRequest = {
    q,
    active: filter === "inactive" ? false : filter === "all" ? undefined : true,
    lowBalance: filter === "low" ? true : undefined,
    inactiveDays: filter === "dormant" ? 90 : undefined,
    sort: sort as ListCustomersRequest["sort"],
    page,
    size: 25,
  };
  const { data, isFetching, isLoading, error, refetch } = useQuery({
    queryKey: ["customers", params],
    queryFn: () => libreriaApi.customers.listCustomers(params),
    placeholderData: (prev) => prev,
  });

  useEffect(() => {
    if (creating) dlg.current?.showModal?.();
  }, [creating]);

  function set(k: string, v: string) {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    if (k !== "page") n.delete("page");
    setSp(n, { replace: true });
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;
  return (
    <div className="stack-lg">
      <section className="view-heading row-between">
        <div>
          <h1>Clientes</h1>
          <p>{data ? `${data.total} clientes` : "Cargando…"}</p>
        </div>
        <button
          type="button"
          className="btn primary"
          hidden={!canWrite}
          onClick={() => setCreating(true)}
        >
          Nuevo cliente
        </button>
      </section>

      <form
        className="filters"
        role="search"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="field">
          <label htmlFor="cq">Buscar</label>
          <input
            id="cq"
            value={q}
            onChange={(e) => set("q", e.target.value)}
            placeholder="Nombre, código, teléfono…"
          />
        </div>
        <div className="field">
          <label htmlFor="cf">Mostrar</label>
          <select
            id="cf"
            value={filter}
            onChange={(e) => set("filter", e.target.value)}
          >
            <option value="active">Activos</option>
            <option value="low">Saldo bajo</option>
            <option value="dormant">Inactivos (+90 días con saldo)</option>
            <option value="inactive">De baja</option>
            <option value="all">Todos</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="cs">Ordenar por</label>
          <select
            id="cs"
            value={sort}
            onChange={(e) => set("sort", e.target.value)}
          >
            <option value="name">Nombre</option>
            <option value="code">Código</option>
            <option value="balance">Saldo (mayor primero)</option>
            <option value="balanceAsc">Saldo (menor primero)</option>
            <option value="recent">Último movimiento</option>
          </select>
        </div>
        <DownloadLink
          className="btn secondary" request={() => libreriaApi.exports.exportDataRaw({ file: "customers.csv" })} filename="clientes.csv">
          Exportar CSV
        </DownloadLink>
        <DownloadLink
          className="btn secondary" request={() => libreriaApi.exports.exportDataRaw({ file: "customers.xlsx" })} filename="clientes.xlsx">
          Exportar Excel
        </DownloadLink>
      </form>

      {error && !data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isLoading ? (
        <Skeleton rows={8} />
      ) : data && data.items.length === 0 ? (
        <EmptyState title="No hay clientes que coincidan" icon="users">
          Cambia la búsqueda o el filtro, o crea un cliente nuevo.
        </EmptyState>
      ) : (
        <div
          className={`table-wrap ${isFetching ? "busy" : ""}`}
          tabIndex={0}
          role="region"
          aria-label="Tabla de clientes"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Nombre</th>
                <th scope="col">Teléfono</th>
                <th scope="col" className="r">
                  Saldo
                </th>
                <th scope="col">Último movimiento</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((c) => (
                <tr key={c.id}>
                  <td>{c.code}</td>
                  <td>
                    <Link to={`/clientes/${c.id}`} viewTransition>{c.name}</Link>
                    {!c.active && <span className="badge">De baja</span>}
                  </td>
                  <td>{c.phone ?? ""}</td>
                  <td className="r num">{formatCents(c.balanceCents)}</td>
                  <td>{formatDate(c.lastEntryAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager page={page} pages={pages} onPage={(p) => set("page", String(p))} />

      {creating && (
        <dialog
          ref={dlg}
          className="dialog wide"
          aria-labelledby="new-title"
          onClose={() => setCreating(false)}
        >
          <h2 id="new-title">Nuevo cliente</h2>
          <CustomerForm
            onCancel={() => dlg.current?.close()}
            onSaved={(c) => {
              dlg.current?.close();
              nav(`/clientes/${c.id}`);
            }}
          />
        </dialog>
      )}
    </div>
  );
}
