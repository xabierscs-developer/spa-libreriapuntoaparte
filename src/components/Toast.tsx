import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Icon } from "./Icon";

type Kind = "info" | "error";
interface ToastApi {
  notify: (message: string, kind?: Kind) => void;
}
interface Item {
  id: number;
  text: string;
  kind: Kind;
}

const Ctx = createContext<ToastApi>({ notify: () => {} });
export const useToast = () => useContext(Ctx);

const MAX_VISIBLE = 3;

function ToastItem({ item, onClose }: { item: Item; onClose: (id: number) => void }) {
  const paused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const arm = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onClose(item.id), item.kind === "error" ? 9000 : 5000);
  }, [item.id, item.kind, onClose]);

  useEffect(() => {
    arm();
    return () => clearTimeout(timer.current);
  }, [arm]);

  return (
    <div
      className={`toast ${item.kind === "error" ? "error" : ""}`}
      onPointerEnter={() => { paused.current = true; clearTimeout(timer.current); }}
      onPointerLeave={() => { paused.current = false; arm(); }}
      onFocus={() => clearTimeout(timer.current)}
      onBlur={() => { if (!paused.current) arm(); }}
    >
      <Icon name={item.kind === "error" ? "alert" : "check"} />
      <span>{item.text}</span>
      <button type="button" className="toast-close" aria-label="Cerrar aviso" onClick={() => onClose(item.id)}>
        <Icon name="close" />
      </button>
    </div>
  );
}

/**
 * Región `role="status"` (siempre presente, para que los lectores de pantalla anuncien cada
 * resultado). Los avisos se apilan, se cierran con el botón y se pausan con el puntero o el foco.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);

  const close = useCallback((id: number) => setItems((cur) => cur.filter((t) => t.id !== id)), []);
  const notify = useCallback((text: string, kind: Kind = "info") => {
    setItems((cur) => [...cur, { id: ++seq.current, text, kind }].slice(-MAX_VISIBLE));
  }, []);
  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite" aria-relevant="additions text">
        {items.map((t) => (
          <ToastItem key={t.id} item={t} onClose={close} />
        ))}
      </div>
    </Ctx.Provider>
  );
}
