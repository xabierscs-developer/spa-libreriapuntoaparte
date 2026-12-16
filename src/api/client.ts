import {
  AuditApi, BackupsApi, Configuration, CustomersApi, DashboardApi, ExportsApi,
  FetchError, HealthApi, ImportsApi, LedgerApi, OperatorsApi, ReceiptsApi, SettingsApi,
  type ApiResponse,
} from "../generated/app-hub";

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

const MESSAGES: Record<string, string> = {
  INSUFFICIENT_BALANCE: "Saldo insuficiente.",
  IDEMPOTENCY_CONFLICT:
    "Esta operación ya se envió con otros datos. Vuelve a empezar.",
  ALREADY_REVERSED: "Este movimiento ya está anulado.",
  ALREADY_A_REVERSAL:
    "Una anulación no se puede anular. Haz un movimiento nuevo.",
  STALE_VERSION: "Otra persona modificó este cliente. Actualiza los datos.",
  FILE_ALREADY_IMPORTED: "Este fichero ya se importó.",
  CUSTOMER_HAS_BALANCE:
    "El cliente tiene saldo: devuélvelo o ajústalo antes de darlo de baja.",
  CUSTOMER_INACTIVE: "El cliente está de baja.",
  DUPLICATE: "Ya existe un cliente con ese código o documento.",
  FILE_TOO_LARGE: "El fichero supera 50 MB.",
  IMPORT_HAS_ERRORS: "La importación tiene filas con errores.",
};

export function friendly(e: unknown): string {
  if (e instanceof ApiError) return MESSAGES[e.code] ?? e.message;
  if (e instanceof TypeError || e instanceof FetchError)
    return "No se pudo conectar con el servidor. Comprueba que está encendido.";
  return e instanceof Error ? e.message : "Error desconocido";
}


async function toError(response: Response): Promise<ApiError> {
  let code = "HTTP_" + response.status;
  let message = response.statusText || "Error";
  try {
    const problem = await response.json();
    code = problem.code ?? code;
    message = problem.detail ?? problem.title ?? message;
  } catch { /* La respuesta puede no contener JSON. */ }
  return new ApiError(response.status, code, message);
}

const configuration = new Configuration({
  basePath: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  credentials: "same-origin",
  apiKey: "papeleria-ui",
  headers: { "X-Requested-With": "papeleria-ui" },
  middleware: [{
    post: async ({ response }) => {
      if (!response.ok) {
        const error = await toError(response.clone());
        if (error.code === "OPERATOR_REQUIRED") window.dispatchEvent(new Event("operator-required"));
        throw error;
      }
      return response;
    },
  }],
});

// Los servicios, métodos, rutas y tipos proceden del OpenAPI fijado en api-contract.json.
export const libreriaApi = {
  customers: new CustomersApi(configuration),
  ledger: new LedgerApi(configuration),
  operators: new OperatorsApi(configuration),
  settings: new SettingsApi(configuration),
  health: new HealthApi(configuration),
  backups: new BackupsApi(configuration),
  dashboard: new DashboardApi(configuration),
  audit: new AuditApi(configuration),
  exports: new ExportsApi(configuration),
  imports: new ImportsApi(configuration),
  receipts: new ReceiptsApi(configuration),
};

export async function download(request: Promise<ApiResponse<Blob>>, fallbackName: string): Promise<void> {
  const { raw } = await request;
  const blob = await raw.blob();
  const disposition = raw.headers.get("Content-Disposition") ?? "";
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Operaciones de mantenimiento complementarias al cliente del contrato publicado.
export async function management<T = void>(path: string, method: string, body?: unknown, key?: string): Promise<T> {
  const response = await fetch((import.meta.env.VITE_API_BASE_URL || "/api/v1") + path, {
    method, credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-Requested-With": "papeleria-ui", ...(key ? { "Idempotency-Key": key } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await toError(response);
    if (error.code === "OPERATOR_REQUIRED") window.dispatchEvent(new Event("operator-required"));
    throw error;
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
