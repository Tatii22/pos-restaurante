import type { ChartOptions } from "chart.js";
import { money } from "./utils";

/** Colores de las gráficas: tokens pos-* (tailwind.config.ts). */
export const COLOR_GRAFICA = {
  accent: "#3EB489",
  accentSoft: "rgba(62,180,137,0.15)",
  forest: "#2A7B5E",
  danger: "#DC2626",
  dangerDark: "#B91C1C",
  dangerSoft: "rgba(220,38,38,0.12)",
  warning: "#D97706",
  info: "#2563EB",
  muted: "#8E918F",
  texto: "#2E2E2E"
};

const numeroEsCO = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

function ejeYTooltip() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index" as const, intersect: false },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { callback: (v: string | number) => numeroEsCO.format(Number(v)) }
      }
    },
    plugins: {
      legend: { position: "bottom" as const },
      tooltip: {
        callbacks: {
          label: (ctx: { dataset: { label?: string }; parsed: { y: number | null } }) =>
            `${ctx.dataset.label ?? ""}: ${money.format(Number(ctx.parsed.y ?? 0))}`
        }
      }
    }
  };
}

/** Gráfica de líneas con eje y tooltips en pesos es-CO (500.000). */
export const opcionesLineaMoneda = (): ChartOptions<"line"> => ejeYTooltip();

/** Gráfica de barras con eje y tooltips en pesos es-CO (500.000). */
export const opcionesBarrasMoneda = (): ChartOptions<"bar"> => ejeYTooltip();
