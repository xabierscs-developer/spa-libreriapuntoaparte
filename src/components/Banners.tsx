import { useQuery } from "@tanstack/react-query";
import { libreriaApi } from "../api/client";
import { formatDateTime } from "../lib/format";
import { Icon } from "./Icon";

/** Avisos permanentes: sin backup, reconciliación fallida o servidor no disponible. */
export function Banners() {
  const { data, isError } = useQuery({
    queryKey: ["health"],
    queryFn: () => libreriaApi.health.getHealth(),
    refetchInterval: 60_000,
  });

  return (
    <div className="banners">
      {isError && (
        <div className="banner danger" role="alert">
          <Icon name="alert" />
          <span>
            No hay conexión con el servidor de la papelería. No se puede operar
            hasta que vuelva.
          </span>
        </div>
      )}
      {data && typeof data.reconciliation !== "string" && !data.reconciliation.ok && (
        <div className="banner danger" role="alert">
          <Icon name="alert" />
          <span>
            <strong>Los saldos no cuadran con los movimientos</strong> (
            {data.reconciliation.mismatchedCustomers.length} clientes afectados,
            revisado {formatDateTime(data.reconciliation.checkedAt)}). Avisa a
            quien administra el sistema.
          </span>
        </div>
      )}
      {data && !data.backup.configured && (
        <div className="banner warn" role="note">
          <Icon name="info" />
          <span>
            <strong>Sin copia de seguridad configurada.</strong> Si el disco
            falla se perderían todos los saldos.
          </span>
        </div>
      )}
      {data?.backup.lastError && (
        <div className="banner danger" role="alert">
          <Icon name="alert" />
          <span>La última copia de seguridad falló: {data.backup.lastError}</span>
        </div>
      )}
    </div>
  );
}
