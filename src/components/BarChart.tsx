import type { CSSProperties } from "react";
import { formatCents } from "../lib/money";

export interface DayPoint {
  day: string; // AAAA-MM-DD
  topupsCents: number;
  spendsCents: number;
}

const label = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

/** Menor múltiplo "redondo" (1, 2, 2.5, 5 × 10^n) de céntimos que contiene el máximo. */
export function niceMax(max: number): number {
  if (max <= 0) return 100;
  const exp = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * exp >= max) return Math.round(m * exp);
  return 10 * exp;
}

const axis = (cents: number) =>
  cents % 100 === 0 ? `${cents / 100} €` : formatCents(cents);

const height = (pct: number) => ({ "--v": pct }) as CSSProperties;

/**
 * Gráfico de barras agrupadas con HTML y CSS (sin librería): los colores salen de los tokens,
 * las barras de consumo llevan trama además de color, cada día es enfocable con teclado y hay
 * una tabla equivalente. Los importes se mantienen en céntimos enteros.
 */
export function BarChart({ data }: { data: DayPoint[] }) {
  const top = niceMax(Math.max(0, ...data.flatMap((d) => [d.topupsCents, d.spendsCents])));
  const step = Math.ceil(data.length / 10);
  const pct = (c: number) => (c / top) * 100;

  return (
    <div>
      <p className="chart-legend" aria-hidden="true">
        <span><i className="swatch" />Recargas</span>
        <span><i className="swatch spend" />Consumos</span>
      </p>
      <div className="chart">
        <div className="chart-axis" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="num">{axis(Math.round((top * i) / 4))}</span>
          ))}
        </div>
        <div className="chart-scroll">
          <ol className="chart-bars" role="list" aria-label="Recargas y consumos por día">
            {data.map((d, i) => (
              <li
                key={d.day}
                tabIndex={0}
                aria-label={`${label(d.day)}: recargas ${formatCents(d.topupsCents)}, consumos ${formatCents(d.spendsCents)}`}
              >
                <span className="bar" style={height(pct(d.topupsCents))} aria-hidden="true" />
                <span className="bar spend" style={height(pct(d.spendsCents))} aria-hidden="true" />
                {i % step === 0 && <span className="tick" aria-hidden="true">{label(d.day)}</span>}
                <span className="tip" aria-hidden="true">
                  {label(d.day)}<br />
                  Recargas {formatCents(d.topupsCents)}<br />
                  Consumos {formatCents(d.spendsCents)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <details className="data-table">
        <summary>Ver los datos en una tabla</summary>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Datos del gráfico">
          <table>
            <thead>
              <tr>
                <th scope="col">Día</th>
                <th scope="col" className="r">Recargas</th>
                <th scope="col" className="r">Consumos</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.day}>
                  <th scope="row">{label(d.day)}</th>
                  <td className="r num">{formatCents(d.topupsCents)}</td>
                  <td className="r num">{formatCents(d.spendsCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
