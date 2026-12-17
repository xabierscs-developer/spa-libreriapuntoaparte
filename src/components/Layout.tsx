import { useQuery } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { libreriaApi } from "../api/client";
import { Banners } from "./Banners";
import { Icon, type IconName } from "./Icon";
import { useChangeOperator } from "./OperatorProvider";

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "Caja", icon: "cash", end: true },
  { to: "/clientes", label: "Clientes", icon: "users" },
  { to: "/movimientos", label: "Movimientos", icon: "ledger" },
  { to: "/panel", label: "Panel", icon: "chart" },
  { to: "/ajustes", label: "Ajustes", icon: "settings" },
];

const TITLES: [RegExp, string][] = [
  [/^\/$/, "Caja"],
  [/^\/clientes\/\d+/, "Cliente"],
  [/^\/clientes/, "Clientes"],
  [/^\/movimientos/, "Movimientos"],
  [/^\/panel/, "Panel"],
  [/^\/importar/, "Importar"],
  [/^\/auditoria/, "Auditoría"],
  [/^\/ajustes/, "Ajustes"],
  [/^\/ticket/, "Ticket"],
];

// React 18 no tipa los atributos de la Popover API: se pasan como props sueltas.
const popoverAttrs = { popover: "auto" } as Record<string, string>;
const popoverTarget = { popovertarget: "shortcuts" } as Record<string, string>;

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

export function Layout() {
  const changeOperator = useChangeOperator();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  const search = useRef<HTMLInputElement>(null);
  const openBtn = useRef<HTMLButtonElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const help = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  // `inert` aún no es un atributo booleano tipado en React 18: se fija por propiedad del DOM
  useEffect(() => {
    if (workspace.current) workspace.current.inert = menu;
    if (menu) closeBtn.current?.focus();
  }, [menu]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 700px)");
    function onResize(event: MediaQueryListEvent) {
      if (event.matches) setMenu(false);
    }
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
  }, []);

  // Al cerrar hay que quitar `inert` ANTES de enfocar el botón (un elemento inert no admite foco)
  const closeMenu = useCallback(() => {
    if (workspace.current) workspace.current.inert = false;
    setMenu(false);
    openBtn.current?.focus();
  }, []);
  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: () => libreriaApi.operators.getMe(),
  });

  const title =
    TITLES.find(([re]) => re.test(loc.pathname))?.[1] ?? "No encontrado";

  // título del documento, foco en el contenido y cierre del menú móvil al cambiar de vista
  useEffect(() => {
    document.title = `${title} · Papelería`;
    setMenu(false);
    if (workspace.current) workspace.current.inert = false;
    if (first.current) {
      first.current = false;
      return;
    }
    // No robar el foco si la vista ya lo ha tomado (p. ej. el buscador de la caja con autoFocus)
    if (!main.current?.contains(document.activeElement)) {
      main.current?.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }, [loc.pathname, title]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search.current?.focus();
      } else if (e.key === "Escape" && menu) {
        closeMenu();
      } else if (e.key === "?" && !isTyping(e.target) && !e.ctrlKey && !e.metaKey) {
        (help.current as (HTMLElement & { togglePopover?: () => void }) | null)?.togglePopover?.();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu, closeMenu]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = search.current?.value.trim() ?? "";
    nav(q ? `/clientes?q=${encodeURIComponent(q)}` : "/clientes");
  }

  return (
    <>
      <aside
        className={`site-nav ${menu ? "open" : ""}`}
        id="site-nav"
        aria-label="Navegación"
      >
        <button ref={closeBtn} type="button" className="btn secondary menu-close" aria-label="Cerrar navegación" onClick={closeMenu}>
          <Icon name="close" /> Cerrar
        </button>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="cash" />
          </span>
          <span>Librería Punto Aparte</span>
        </div>
        <nav aria-label="Principal">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="nav-link" viewTransition>
              <Icon name={n.icon} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="operator">
          <div className="operator-name" title={me?.name}>{me?.name ?? "…"}</div>
          <button type="button" className="btn secondary" onClick={changeOperator}>
            <Icon name="switch" /> Cambiar operario
          </button>
        </div>
      </aside>
      <div className={`scrim ${menu ? "show" : ""}`} onClick={closeMenu} aria-hidden="true" />
      <div className="workspace" ref={workspace}>
        <header className="topbar">
          <button
            ref={openBtn}
            type="button"
            className="btn secondary menu-open"
            aria-controls="site-nav"
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            <Icon name="menu" /> Menú
          </button>
          <form className="search" role="search" onSubmit={submit}>
            <label htmlFor="global-search" className="sr-only">
              Buscar clientes
            </label>
            <Icon name="search" />
            <input
              id="global-search"
              ref={search}
              type="search"
              placeholder="Buscar cliente…"
              autoComplete="off"
              aria-keyshortcuts="Control+K"
            />
            <kbd aria-hidden="true">Ctrl K</kbd>
          </form>
          <div className="topbar-actions">
            <button type="button" className="btn secondary shortcuts-btn" {...popoverTarget}>
              <Icon name="keyboard" /> Atajos
            </button>
            <div id="shortcuts" ref={help} className="shortcuts" {...popoverAttrs}>
              <h2>Atajos de teclado</h2>
              <dl>
                <dt>Buscar cliente</dt>
                <dd><kbd>Ctrl</kbd><kbd>K</kbd></dd>
                <dt>Mostrar esta ayuda</dt>
                <dd><kbd>?</kbd></dd>
                <dt>Cerrar diálogo o menú</dt>
                <dd><kbd>Esc</kbd></dd>
                <dt>Elegir cliente de la lista</dt>
                <dd><kbd>↑</kbd><kbd>↓</kbd><kbd>Intro</kbd></dd>
              </dl>
            </div>
          </div>
        </header>
        <Banners />
        <main id="main" ref={main} tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </>
  );
}
