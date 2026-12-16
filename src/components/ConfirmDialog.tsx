import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { friendly } from "../api/client";
import { Icon } from "./Icon";

interface Props {
  title: string;
  description: string;
  details: { label: string; value: ReactNode }[];
  confirmLabel: string;
  pendingLabel?: string;
  warning?: string;
  danger?: boolean;
  onConfirm: () => unknown | Promise<unknown>;
  onClose: () => void;
}

/** A single confirmation surface, with safe initial focus and native focus trapping. */
export function ConfirmDialog({ title, description, details, confirmLabel, pendingLabel = "Guardando…", warning,
  danger = false, onConfirm, onClose }: Props) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.showModal();
    cancel.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  async function submit() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(friendly(e));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <dialog ref={ref} className={`dialog confirm-dialog ${danger ? "is-danger" : ""}`}
      aria-labelledby={`${id}-title`} aria-describedby={`${id}-description${warning ? ` ${id}-warning` : ""}`} aria-busy={pending}
      onCancel={(event) => { event.preventDefault(); if (!busy.current) onClose(); }}>
      <div className="confirm-heading">
        <span className="confirm-icon"><Icon name={danger ? "trash" : "switch"} /></span>
        <button type="button" className="confirm-close" aria-label="Cerrar confirmación" disabled={pending} onClick={onClose}><Icon name="close" /></button>
      </div>
      <h2 id={`${id}-title`}>{title}</h2>
      <p id={`${id}-description`} className="confirm-description">{description}</p>
      <dl className="confirm-details">
        {details.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {warning && <p id={`${id}-warning`} className="confirm-warning"><Icon name="alert" /><span>{warning}</span></p>}
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="confirm-actions">
        <button ref={cancel} type="button" className="btn secondary" disabled={pending} onClick={onClose}>Cancelar</button>
        <button type="button" className={`btn ${danger ? "danger" : "primary"}`} disabled={pending} onClick={submit}>
          {pending ? <><span className="confirm-spinner" aria-hidden="true" />{pendingLabel}</> : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
