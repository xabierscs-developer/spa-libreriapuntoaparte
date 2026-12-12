import type { ReactNode } from "react";
import { friendly } from "../api/client";
import { Icon, type IconName } from "./Icon";

/** Marcador de carga: reserva el espacio para no desplazar el contenido al llegar los datos. */
export function Skeleton({ rows = 5, label = "Cargando…" }: { rows?: number; label?: string }) {
  return (
    <div className="skeleton-table" role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="skeleton" aria-hidden="true" style={{ inlineSize: `${100 - ((i * 7) % 28)}%` }} />
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div className="skeleton-cards" role="status" aria-busy="true">
      <span className="sr-only">Cargando…</span>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="skeleton" aria-hidden="true" />
      ))}
    </div>
  );
}

export function EmptyState({ title, children, icon = "inbox" }: { title: string; children?: ReactNode; icon?: IconName }) {
  return (
    <div className="empty-state">
      <Icon name={icon} />
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="empty-state error" role="alert">
      <Icon name="alert" />
      <strong>No se han podido cargar los datos</strong>
      <p>{friendly(error)}</p>
      {onRetry && (
        <button type="button" className="btn secondary" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  );
}
