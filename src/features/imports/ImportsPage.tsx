import { DownloadLink } from "../../components/DownloadLink";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { libreriaApi, friendly } from "../../api/client";
import type { ImportRowView } from "../../api/types";
import { useToast } from "../../components/Toast";

const COLUMNS: Record<string, string[]> = {
  CUSTOMERS: ["code", "name", "phone", "document", "notes", "initial_balance"],
  MOVEMENTS: ["row_id", "customer_code", "type", "amount", "note"],
};

function RowsTable({
  rows,
  columns,
  title,
}: {
  rows: ImportRowView[];
  columns: string[];
  title: string;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={title}>
      <table>
        <thead>
          <tr>
            <th scope="col">Fila</th>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
            <th scope="col">Errores</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.row}
              className={r.errors.length ? "row-error" : undefined}
            >
              <td className="num">{r.row}</td>
              {columns.map((c) => (
                <td key={c}>{r.values[c] ?? ""}</td>
              ))}
              <td>
                {r.errors.map((e) => `${e.column}: ${e.message}`).join("; ")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ImportsPage() {
  const [kind, setKind] = useState<"CUSTOMERS" | "MOVEMENTS">("CUSTOMERS");
  const [preserveBalance, setPreserveBalance] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const { notify } = useToast();

  const { data: job } = useQuery({
    queryKey: ["import", jobId],
    queryFn: () => libreriaApi.imports.previewImport({ id: jobId! }),
    enabled: !!jobId,
  });

  const upload = useMutation({
    mutationFn: async () => {
      const f = file.current?.files?.[0];
      if (!f) throw new Error("Elige un fichero .csv o .xlsx");
      return libreriaApi.imports.uploadImport({
        kind: kind === "MOVEMENTS" && preserveBalance ? "MOVEMENT_HISTORY" : kind,
        file: f,
      });
    },
    onSuccess: (j) => {
      setJobId(j.id);
      qc.setQueryData(["import", j.id], j);
      notify(
        j.errorRows
          ? `Fichero con ${j.errorRows} filas con errores.`
          : "Fichero válido. Revisa la vista previa y confirma.",
      );
    },
    onError: (e) => notify(friendly(e), "error"),
  });

  const confirm = useMutation({
    mutationFn: () => libreriaApi.imports.confirmImport({ id: jobId! }),
    onSuccess: (j) => {
      if (!j) return;
      qc.setQueryData(["import", j.id], j);
      for (const k of [
        "customers",
        "customer",
        "ledger",
        "suggest",
        "dashboard",
      ])
        qc.invalidateQueries({ queryKey: [k] });
      notify(`Importación ejecutada: ${j.okRows} filas.`);
    },
    onError: (e) => notify(friendly(e), "error"),
  });

  const discard = useMutation({
    mutationFn: (id: string) =>
      libreriaApi.imports.discardImport({ id }),
    onMutate: () => file.current?.files?.[0],
    onSuccess: (_r, id, discardedFile) => {
      setJobId((cur) => cur === id ? null : cur);
      // Una selección nueva puede llegar antes de que termine el descarte.
      if (file.current && file.current.files?.[0] === discardedFile) file.current.value = "";
      notify("Importación descartada.");
    },
    onError: (e) => notify(friendly(e), "error"),
  });

  const cols = COLUMNS[job?.kind ?? kind];
  return (
    <div className="stack-lg">
      <section className="view-heading">
        <h1>Importar</h1>
        <p>
          Sube un CSV o XLSX, revisa la vista previa y confirma. Todo o nada: si
          hay errores no se importa nada.
        </p>
      </section>

      <section className="panel stack">
        <form
          className="filters"
          onSubmit={(e) => {
            e.preventDefault();
            if (!upload.isPending) upload.mutate();
          }}
        >
          <div className="field">
            <label htmlFor="ik">Qué quieres importar</label>
            <select
              id="ik"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as typeof kind);
                setPreserveBalance(false);
              }}
            >
              <option value="CUSTOMERS">
                Clientes (con saldo inicial opcional)
              </option>
              <option value="MOVEMENTS">
                Movimientos (ingresos y gastos)
              </option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="if">Fichero (.csv o .xlsx, máx. 50 MB)</label>
            <input id="if" ref={file} type="file" accept=".csv,.xlsx" />
          </div>
          <button
            type="submit"
            className="btn primary"
            disabled={upload.isPending}
          >
            {upload.isPending ? "Validando…" : "Subir y validar"}
          </button>
        </form>
        <p className="muted">{kind === "CUSTOMERS"
          ? "El saldo inicial puede ser positivo, negativo o cero (por ejemplo, -75,00)."
          : "Admite importes positivos o negativos, con coma o punto decimal. Los importes negativos se importan como gastos; revisa el tipo en la vista previa. Tipo: INGRESO/TOPUP o GASTO/SPEND. Las filas con importe cero se aceptan sin generar un movimiento."}</p>
        {kind === "MOVEMENTS" && (
          <label>
            <input
              type="checkbox"
              checked={preserveBalance}
              onChange={(e) => setPreserveBalance(e.target.checked)}
            />{" "}
            Estos movimientos ya están incluidos en el saldo actual
          </label>
        )}
        <p className="muted">
          Plantillas:{" "}
          <DownloadLink request={() => libreriaApi.imports.downloadImportTemplateRaw({ file: `${kind.toLowerCase()}.csv` })} filename="plantilla.csv">
            CSV
          </DownloadLink>{" "}
          ·{" "}
          <DownloadLink request={() => libreriaApi.imports.downloadImportTemplateRaw({ file: `${kind.toLowerCase()}.xlsx` })} filename="plantilla.xlsx">
            Excel
          </DownloadLink>
        </p>
      </section>

      {job && (
        <section className="stack" aria-labelledby="prev-h">
          <h2 id="prev-h">Vista previa: {job.fileName}</h2>
          {job.kind === "MOVEMENTS" && (
            <p>{job.preserveBalance
              ? "Los movimientos se guardarán en el historial y cada cliente conservará su saldo actual."
              : "Los movimientos se aplicarán al saldo de cada cliente."}</p>
          )}
          <p className="totals" role="status">
            {job.totalRows} filas ·{" "}
            <strong className="pos">{job.okRows} correctas</strong> ·{" "}
            <strong className={job.errorRows ? "neg" : ""}>
              {job.errorRows} con errores
            </strong>{" "}
            · Estado: {job.status}
          </p>
          {job.errorRows > 0 && (
            <>
              <h3>
                Errores{" "}
                {job.errorRows > job.errors.length
                  ? `(primeros ${job.errors.length})`
                  : ""}
              </h3>
              <RowsTable
                rows={job.errors}
                columns={cols}
                title="Filas con errores"
              />
              <p>
                <DownloadLink request={() => libreriaApi.imports.downloadImportErrorsRaw({ id: job.id })} filename="errores.csv">
                  Descargar errores en CSV
                </DownloadLink>
              </p>
            </>
          )}
          <h3>Primeras filas</h3>
          <RowsTable rows={job.sample} columns={cols} title="Primeras filas" />
          {job.status === "VALIDATED" && (
            <div className="actions">
              <button
                type="button"
                className="btn secondary"
                disabled={discard.isPending}
                onClick={() => discard.mutate(job.id)}
              >
                Descartar
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={job.errorRows > 0 || confirm.isPending}
                onClick={() => confirm.mutate()}
              >
                {confirm.isPending
                  ? "Importando… no cierres esta ventana"
                  : "Confirmar e importar"}
              </button>
            </div>
          )}
          {confirm.isPending && (
            <p className="muted">
              Mientras dura la importación, las demás operaciones esperan unos
              segundos.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
