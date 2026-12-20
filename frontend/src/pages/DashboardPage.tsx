import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Line } from "react-chartjs-2";
import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
} from "chart.js";
import { posApi } from "../shared/api/posApi";
import { money } from "../shared/utils";
import { ErrorState, LoadingState } from "../shared/EstadosVista";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

function dateYmd(deltaDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() - deltaDays);
  return d.toISOString().slice(0, 10);
}

function startOfMonthYmd(): string {
  const d = new Date();
  d.setDate(1);
  return d.toISOString().slice(0, 10);
}

export function DashboardPage() {
  const today = dateYmd(0);
  const monthStart = startOfMonthYmd();
  const reportQ = useQuery({
    queryKey: ["dashboard-report-month", monthStart, today],
    queryFn: () => posApi.getReporteVentas(monthStart, today)
  });
  const rentQ = useQuery({
    queryKey: ["dashboard-rent-month", monthStart, today],
    queryFn: () => posApi.getReporteRentabilidad(monthStart, today)
  });

  const chartQ = useQuery({
    queryKey: ["dashboard-month-trend", monthStart, today],
    queryFn: async () => {
      const start = new Date(monthStart);
      const end = new Date(today);
      const days: string[] = [];
      const cursor = new Date(start);
      while (cursor <= end) {
        days.push(cursor.toISOString().slice(0, 10));
        cursor.setDate(cursor.getDate() + 1);
      }
      const [ventas, gastos] = await Promise.all([
        Promise.all(days.map((d) => posApi.getReporteVentas(d, d))),
        Promise.all(days.map((d) => posApi.getReporteRentabilidad(d, d)))
      ]);
      return { days, ventas, gastos };
    }
  });

  const lineData = useMemo(() => {
    if (!chartQ.data) return null;
    return {
      labels: chartQ.data.days.map((d) => String(Number(d.slice(8, 10)))),
      datasets: [
        {
          label: "Ventas netas",
          data: chartQ.data.ventas.map((v) => Number(v.totalNeto || 0)),
          borderColor: "#16a34a",
          backgroundColor: "rgba(22,163,74,0.2)"
        },
        {
          label: "Gastos",
          data: chartQ.data.gastos.map((g) => Number(g.totalGastos || 0)),
          borderColor: "#ef4444",
          backgroundColor: "rgba(239,68,68,0.2)"
        }
      ]
    };
  }, [chartQ.data]);
  const monthLabel = useMemo(() => {
    const raw = new Date(`${monthStart}T00:00:00`).toLocaleDateString("es-CO", { month: "long" });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [monthStart]);

  const resumen = reportQ.data;
  const rent = rentQ.data;

  const kpisLoading = reportQ.isLoading || rentQ.isLoading;
  const kpisError = reportQ.error || rentQ.error;

  return (
    <div className="grid gap-4">
      <h2 className="text-2xl font-semibold">Panel administrativo</h2>

      {kpisLoading && <LoadingState label="Cargando resumen del mes…" rows={2} />}
      {kpisError && <ErrorState error={kpisError} />}

      {!kpisLoading && !kpisError && (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
        <div className="card p-4">
              <p className="text-sm text-pos-muted">Ventas del mes</p>
              <p className="text-2xl font-bold">{resumen?.totalVentas ?? 0}</p>
            </div>
            <div className="card p-4 bg-pos-accentSoft border-l-4 border-pos-accent shadow-pos">
              <p className="text-sm text-pos-forest font-medium">Ganancia del mes</p>
              <p className="text-2xl font-bold text-pos-forest">{money.format(rent?.gananciaNeta ?? 0)}</p>
              <p className="text-xs text-pos-forest opacity-70 mt-0.5">Recaudo real − gastos totales</p>
            </div>
            <div className="card p-4">
              <p className="text-sm text-pos-muted">Recaudo real</p>
              <p className="text-2xl font-bold">{money.format(rent?.recaudoReal ?? 0)}</p>
              <p className="text-xs text-pos-muted mt-0.5">Contado + abonos cobrados</p>
            </div>
            <div className="card p-4">
              <p className="text-sm text-pos-muted">Efectivo</p>
              <p className="text-2xl font-bold">{money.format(rent?.totalVentasEfectivo ?? 0)}</p>
            </div>
            <div className="card p-4">
              <p className="text-sm text-pos-muted">Transferencia</p>
              <p className="text-2xl font-bold">{money.format(rent?.totalVentasTransferencia ?? 0)}</p>
            </div>
            <div className="card p-4">
              <p className="text-sm text-pos-muted">Gastos totales</p>
              <p className="text-2xl font-bold">{money.format(rent?.totalGastos ?? 0)}</p>
              <p className="text-xs text-pos-muted mt-0.5">Caja + administrativos</p>
            </div>
      </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <div className="card p-4">
          <h3 className="mb-3 text-lg font-semibold">Tendencia del mes</h3>
          {lineData ? (
            <>
              <Line data={lineData} />
              <p className="mt-2 text-center text-sm text-pos-muted">{monthLabel}</p>
            </>
          ) : chartQ.isError ? (
            <ErrorState error={chartQ.error} />
          ) : (
            <LoadingState label="Cargando gráfico…" rows={4} />
          )}
        </div>

        <div className="card p-4">
          <h3 className="mb-3 text-lg font-semibold">Resumen del mes</h3>
          {kpisLoading ? (
            <LoadingState label="Cargando resumen…" rows={4} />
          ) : kpisError ? (
            <ErrorState error={kpisError} />
          ) : (
          <div className="space-y-2 text-sm">
            <p className="flex justify-between">
              <span className="text-pos-muted">Vendido total</span>
              <span className="font-semibold">{money.format(resumen?.totalBruto ?? 0)}</span>
            </p>
            <p className="flex justify-between text-xs text-pos-muted italic">
              <span>⚠︎ {money.format(resumen?.carteraPendienteTotal ?? 0)} en deudas — aún no se cobró</span>
            </p>
            <hr className="border-pos-border my-1" />
            <p className="flex justify-between">
              <span className="text-pos-muted">Dinero real que entró a caja</span>
              <span className="font-semibold text-pos-forest">{money.format(rent?.recaudoReal ?? 0)}</span>
            </p>
            <p className="flex justify-between">
              <span className="text-pos-muted">Gastos totales</span>
              <span className="font-semibold text-pos-danger">{money.format(rent?.totalGastos ?? 0)}</span>
            </p>
            <hr className="border-pos-border my-1" />
            <p className="flex justify-between font-bold text-base">
              <span>Ganancia neta</span>
              <span className="text-pos-forest">{money.format(rent?.gananciaNeta ?? 0)}</span>
            </p>
            {(resumen?.totalAbonos ?? 0) > 0 && (
              <p className="text-[11px] text-pos-muted italic leading-relaxed">
                El ingreso a caja incluyen {money.format(resumen?.totalAbonos ?? 0)} de abonos de fiados anteriores.
              </p>
            )}
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
