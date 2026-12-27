import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Line } from "react-chartjs-2";
import { CategoryScale, Chart as ChartJS, Filler, Legend, LineElement, LinearScale, PointElement, Tooltip } from "chart.js";
import { posApi } from "../shared/api/posApi";
import { money } from "../shared/utils";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import { startOfMonth, today } from "../shared/dateUtils";
import { COLOR_GRAFICA, opcionesLineaMoneda } from "../shared/graficas";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

/** Dashboard = resumen rápido del mes: 4 cifras y la tendencia diaria. El detalle vive en Reportes. */
export function DashboardPage() {
  const hoy = today();
  const inicioMes = startOfMonth();

  const rentQ = useQuery({
    queryKey: ["dashboard-rentabilidad-mes", inicioMes, hoy],
    queryFn: () => posApi.getReporteRentabilidad(inicioMes, hoy)
  });
  const serieQ = useQuery({
    queryKey: ["dashboard-serie-diaria", inicioMes, hoy],
    queryFn: () => posApi.getSerieDiaria(inicioMes, hoy)
  });

  const lineData = useMemo(() => {
    const serie = serieQ.data;
    if (!serie) return null;
    return {
      labels: serie.map((d) => String(Number(d.fecha.slice(8, 10)))),
      datasets: [
        {
          label: "Ventas netas",
          data: serie.map((d) => Number(d.ventasNetas || 0)),
          borderColor: COLOR_GRAFICA.accent,
          backgroundColor: COLOR_GRAFICA.accentSoft,
          fill: true,
          tension: 0.3
        },
        {
          label: "Gastos",
          data: serie.map((d) => Number(d.gastos || 0)),
          borderColor: COLOR_GRAFICA.danger,
          backgroundColor: COLOR_GRAFICA.dangerSoft,
          tension: 0.3
        }
      ]
    };
  }, [serieQ.data]);

  const nombreMes = useMemo(() => {
    const raw = new Date(`${inicioMes}T00:00:00`).toLocaleDateString("es-CO", { month: "long", year: "numeric" });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [inicioMes]);

  const rent = rentQ.data;
  const sinMovimiento = !!serieQ.data && serieQ.data.every((d) => !d.ventasNetas && !d.gastos);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-pos-forest">Panel administrativo</h1>
        <p className="text-sm text-pos-muted">Resumen de {nombreMes}. El detalle está en Reportes.</p>
      </header>

      {rentQ.isLoading && <LoadingState label="Cargando resumen del mes…" rows={2} />}
      {rentQ.isError && <ErrorState error={rentQ.error} />}
      {rent && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Cifra
            titulo="Ventas del mes"
            valor={money.format(rent.totalVentasComerciales ?? 0)}
            nota={`${rent.ventas?.length ?? 0} ventas despachadas`}
          />
          <Cifra titulo="Recaudo real" valor={money.format(rent.recaudoReal ?? 0)} nota="Dinero que entró: contado + abonos" />
          <Cifra titulo="Gastos" valor={money.format(rent.totalGastos ?? 0)} nota="Caja + administrativos" />
          <Cifra
            titulo="Ganancia del mes"
            valor={money.format(rent.gananciaNeta ?? 0)}
            nota="Recaudo real − gastos"
            destacada
            negativa={(rent.gananciaNeta ?? 0) < 0}
          />
        </div>
      )}

      <section className="card p-4 md:p-6">
        <h2 className="mb-3 text-lg font-semibold text-pos-forest">Tendencia del mes</h2>
        {serieQ.isError ? (
          <ErrorState error={serieQ.error} />
        ) : !lineData ? (
          <LoadingState label="Cargando gráfica…" rows={4} />
        ) : sinMovimiento ? (
          <EmptyState message="Aún no hay ventas ni gastos este mes." />
        ) : (
          <div className="h-72">
            <Line data={lineData} options={opcionesLineaMoneda()} />
          </div>
        )}
      </section>
    </div>
  );
}

function Cifra({
  titulo,
  valor,
  nota,
  destacada,
  negativa
}: {
  titulo: string;
  valor: string;
  nota: string;
  destacada?: boolean;
  negativa?: boolean;
}) {
  return (
    <div className={`card p-4 ${destacada ? "border-l-4 border-l-pos-accent bg-pos-accentSoft" : ""}`}>
      <p className={`text-sm ${destacada ? "font-medium text-pos-forest" : "text-pos-muted"}`}>{titulo}</p>
      <p className={`text-2xl font-bold tabular-nums ${negativa ? "text-pos-danger" : destacada ? "text-pos-forest" : "text-pos-text"}`}>
        {valor}
      </p>
      <p className="mt-0.5 text-xs text-pos-muted">{nota}</p>
    </div>
  );
}
