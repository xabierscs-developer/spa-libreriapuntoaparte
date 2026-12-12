export function Pager({
  page,
  pages,
  onPage,
  label = "Paginación",
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  label?: string;
}) {
  return (
    <nav className="pager" aria-label={label}>
      <button type="button" className="btn secondary" disabled={page <= 0} onClick={() => onPage(page - 1)}>
        Anterior
      </button>
      <span className="num">
        Página {page + 1} de {pages}
      </span>
      <button type="button" className="btn secondary" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>
        Siguiente
      </button>
    </nav>
  );
}
