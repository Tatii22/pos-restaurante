import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Line } from "react-chartjs-2";
import { CategoryScale, Chart as ChartJS, Filler, Legend, LineElement, LinearScale, PointElement, Tooltip } from "chart.js";
import { ChartColumn } from "lucide-react";
import { posApi } from "./api/posApi";
import { EmptyState, ErrorConReintento, LoadingState } from "./EstadosVista";
import { COLOR_GRAFICA, opcionesLineaMoneda } from "./graficas";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

/** Serie diaria del rango: la comparten el Dashboard y Reportes (misma caché). */
export function useSerieDiaria(fi: string, ff: string) {
  return useQuery({ queryKey: ["serie-diaria", fi, ff], queryFn: () => posApi.getSerieDiaria(fi, ff) });
}

/** Lo vendido y lo gastado cada día. */
export function GraficaVentasGastos({ fi, ff }: { fi: string; ff: string }) {
  const serieQ = useSerieDiaria(fi, ff);
  const unSoloMes = fi.slice(0, 7) === ff.slice(0, 7);

  const datos = useMemo(() => {
    const serie = serieQ.data;
    if (!serie) return null;
    return {
      labels: serie.map((d) => (unSoloMes ? String(Number(d.fecha.slice(8, 10))) : `${d.fecha.slice(8, 10)}/${d.fecha.slice(5, 7)}`)),
      datasets: [
        {
          label: "Vendido",
          data: serie.map((d) => Number(d.ventasNetas || 0)),
          borderColor: COLOR_GRAFICA.forest,
          backgroundColor: COLOR_GRAFICA.accentSoft,
          fill: true,
          tension: 0.25,
          pointRadius: serie.length > 62 ? 0 : 3
        },
        {
          label: "Gastos",
          data: serie.map((d) => Number(d.gastos || 0)),
          borderColor: COLOR_GRAFICA.danger,
          backgroundColor: COLOR_GRAFICA.dangerSoft,
          tension: 0.25,
          pointRadius: serie.length > 62 ? 0 : 3,
          borderDash: [6, 4]
        }
      ]
    };
  }, [serieQ.data, unSoloMes]);

  return (
    <section className="card p-4 md:p-6">
      <h2 className="text-lg font-semibold text-pos-forest">Vendido y gastado por día</h2>
      <p className="text-sm text-pos-text/80">Lo vendido incluye lo fiado.</p>
      {serieQ.isError ? (
        <ErrorConReintento className="mt-3" error={serieQ.error} onReintentar={() => serieQ.refetch()} cargando={serieQ.isFetching} />
      ) : !datos ? (
        <LoadingState className="mt-3" label="Cargando gráfica…" rows={6} />
      ) : serieQ.data!.every((d) => !d.ventasNetas && !d.gastos) ? (
        <EmptyState icon={ChartColumn} message="No hay ventas ni gastos en esas fechas." />
      ) : (
        <div className="mt-3 h-72 lg:h-80">
          <Line data={datos} options={opcionesLineaMoneda()} role="img" aria-label="Lo vendido y lo gastado cada día" />
        </div>
      )}
    </section>
  );
}
