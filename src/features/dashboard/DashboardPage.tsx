import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { libreriaApi } from "../../api/client";
import { BarChart } from "../../components/BarChart";
import { EmptyState, ErrorState, SkeletonCards } from "../../components/States";
import { formatDateTime, todayIso } from "../../lib/format";
import { formatCents } from "../../lib/money";

export function DashboardPage() {
  const [from, setFrom] = useState(todayIso(-29));
  const [to, setTo] = useState(todayIso());
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard", from, to],
    queryFn: ({ signal }) =>
      libreriaApi.dashboard.getDashboardSummary({ from, to }, { signal }),
    placeholderData: (prev) => prev,
  });

  const rec = data?.reconciliation;

  return (
    <div className="stack-lg">
      <section className="view-heading row-between">
        <div>
          <h1>Panel</h1>
          <p>Todas las cifras salen de los movimientos reales.</p>
        </div>
        {rec !== undefined && (
          <p
            className={`status-pill ${typeof rec === "string" ? "" : rec.ok ? "ok" : "bad"}`}
            role="status"
          >
            {typeof rec === "string"
              ? "Cuadre pendiente"
              : rec.ok
                ? `Saldos cuadrados (${formatDateTime(rec.checkedAt)})`
                : "Los saldos NO cuadran"}
          </p>
        )}
      </section>

      <form className="filters" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor="df">Desde</label>
          <input
            id="df"
            type="date"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="dt">Hasta</label>
          <input
            id="dt"
            type="date"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
      </form>

      {error && !data && <ErrorState error={error} onRetry={() => refetch()} />}
      {isLoading && <SkeletonCards count={7} />}

      {data && (
        <>
          <dl className="stats">
            <div>
              <dt>Saldo total en circulación</dt>
              <dd className="num">{formatCents(data.totalBalanceCents)}</dd>
            </div>
            <div>
              <dt>Recargas del periodo</dt>
              <dd className="num">{formatCents(data.totals.topupsCents)}</dd>
            </div>
            <div>
              <dt>Consumos del periodo</dt>
              <dd className="num">{formatCents(data.totals.spendsCents)}</dd>
            </div>
            <div>
              <dt>Ticket medio</dt>
              <dd className="num">{formatCents(data.averageTicketCents)}</dd>
            </div>
            <div>
              <dt>Devoluciones</dt>
              <dd className="num">{formatCents(data.totals.refundsCents)}</dd>
            </div>
            <div>
              <dt>Con saldo bajo</dt>
              <dd>
                <Link to="/clientes?filter=low">{data.lowBalanceCustomers}</Link>
              </dd>
            </div>
            <div>
              <dt>Inactivos con saldo</dt>
              <dd>
                <Link to="/clientes?filter=dormant">{data.inactiveCustomers}</Link>
              </dd>
            </div>
          </dl>

          <section className="panel" aria-labelledby="ch-h">
            <h2 id="ch-h">Recargas y consumos por día</h2>
            {data.series.length === 0 ? (
              <EmptyState title="Sin movimientos en este periodo" icon="chart">
                Prueba con otro rango de fechas.
              </EmptyState>
            ) : (
              <BarChart data={data.series} />
            )}
          </section>

          <div className="grid-2">
            <RankingTable
              id="t1"
              title="Top por consumo"
              head="Consumo"
              rows={data.topCustomersBySpend.map((c) => ({ id: c.id, name: c.name, cents: c.spendCents }))}
            />
            <RankingTable
              id="t2"
              title="Top por saldo"
              head="Saldo"
              rows={data.topCustomersByBalance.map((c) => ({ id: c.id, name: c.name, cents: c.balanceCents }))}
            />
          </div>
        </>
      )}
    </div>
  );
}

function RankingTable({ id, title, head, rows }: {
  id: string;
  title: string;
  head: string;
  rows: { id: number; name: string; cents: number }[];
}) {
  return (
    <section aria-labelledby={id} className="stack">
      <h2 id={id}>{title}</h2>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={title}>
        <table>
          <thead>
            <tr>
              <th scope="col">Cliente</th>
              <th scope="col" className="r">{head}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link to={`/clientes/${c.id}`}>{c.name}</Link>
                </td>
                <td className="r num">{formatCents(c.cents)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={2} className="muted">
                  Sin datos
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
