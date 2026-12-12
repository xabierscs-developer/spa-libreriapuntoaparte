import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BarChart, niceMax } from "../../src/components/BarChart";
import { ToastProvider, useToast } from "../../src/components/Toast";

describe("niceMax", () => {
  it("redondea el máximo a una escala legible en céntimos", () => {
    expect(niceMax(0)).toBe(100);
    expect(niceMax(1)).toBe(1);
    expect(niceMax(730)).toBe(1000);
    expect(niceMax(2500)).toBe(2500);
    expect(niceMax(2501)).toBe(5000);
    expect(niceMax(123456)).toBe(200000);
  });
});

describe("BarChart", () => {
  const data = [
    { day: "2026-12-01", topupsCents: 2000, spendsCents: 250 },
    { day: "2026-12-02", topupsCents: 0, spendsCents: 1250 },
  ];

  it("expone cada día como elemento enfocable con importes en texto y una tabla equivalente", () => {
    render(<BarChart data={data} />);
    const day = screen.getByRole("listitem", { name: /01\/12: recargas 20,00\s€, consumos 2,50\s€/ });
    expect(day).toHaveAttribute("tabindex", "0");
    const table = screen.getByRole("table", { hidden: true });
    expect(within(table).getAllByRole("row", { hidden: true })).toHaveLength(3);
  });

  it("escala las barras respecto al máximo redondeado", () => {
    const { container } = render(<BarChart data={data} />);
    const bars = [...container.querySelectorAll<HTMLElement>(".bar")].map((b) => b.style.getPropertyValue("--v"));
    expect(bars).toEqual(["100", "12.5", "0", "62.5"]);
  });
});

describe("Toast", () => {
  function Trigger() {
    const { notify } = useToast();
    return <button onClick={() => notify("Guardado", "info")}>avisar</button>;
  }

  it("anuncia el aviso en una región status y se puede cerrar", async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByText("avisar"));
    const region = screen.getByRole("status");
    expect(region).toHaveTextContent("Guardado");
    await userEvent.click(screen.getByRole("button", { name: "Cerrar aviso" }));
    expect(region).not.toHaveTextContent("Guardado");
  });
});
