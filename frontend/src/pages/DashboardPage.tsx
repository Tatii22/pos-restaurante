import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChartColumn } from "lucide-react";
import { posApi } from "../shared/api/posApi";
import { money } from "../shared/utils";
import { ErrorConReintento, LoadingState } from "../shared/EstadosVista";
import { startOfMonth, today } from "../shared/dateUtils";
import { GraficaVentasGastos, useSerieDiaria } from "../shared/GraficaVentasGastos";

/** Dashboard = resumen rápido del mes: ganancia, de dónde sale y el movimiento por día. El detalle vive en Reportes. */
export function DashboardPage() {
  const hoy = today();
  const inicioMes = startOfMonth();

  const rentQ = useQuery({
    queryKey: ["dashboard-rentabilidad-mes", inicioMes, hoy],
    queryFn: () => posApi.getReporteRentabilidad(inicioMes, hoy)
  });
  const serieQ = useSerieDiaria(inicioMes, hoy);

  const nombreMes = useMemo(() => {
    return new Date(`${inicioMes}T00:00:00`).toLocaleDateString("es-CO", { month: "long", year: "numeric" });
  }, [inicioMes]);

  const rent = rentQ.data;
  const deHoy = serieQ.data?.find((d) => d.fecha.slice(0, 10) === hoy);
  const ganancia = Number(rent?.gananciaNeta ?? 0);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-pos-forest">Resumen de {nombreMes}</h1>
          <p className="text-sm tabular-nums text-pos-text/80">
            {deHoy ? `Hoy: ${money.format(deHoy.ventasNetas || 0)} en ventas y ${money.format(deHoy.gastos || 0)} en gastos.` : "Desde el 1 hasta hoy."}
          </p>
        </div>
        <Link to="/reportes" className="btn-soft min-h-11 w-full sm:w-auto">
          <ChartColumn size={18} aria-hidden="true" />
          Ver reportes
        </Link>
      </header>

      {rentQ.isLoading && <LoadingState label="Cargando resumen del mes…" rows={3} />}
      {rentQ.isError && <ErrorConReintento error={rentQ.error} onReintentar={() => rentQ.refetch()} cargando={rentQ.isFetching} />}
      {rent && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <section className="card flex flex-col justify-center p-5">
            <h2 className="font-semibold">{ganancia < 0 ? "Pérdida del mes" : "Ganancia del mes"}</h2>
            <p className={`mt-1 text-3xl font-bold tabular-nums ${ganancia < 0 ? "text-pos-danger" : "text-pos-forest"}`}>{money.format(ganancia)}</p>
            <p className="mt-1 text-sm text-pos-text/80">Lo que entró menos los gastos</p>
          </section>
          <dl className="card grid divide-y divide-pos-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <Cifra
              titulo="Vendido"
              valor={money.format(rent.totalVentasComerciales ?? 0)}
              nota={rent.ventas?.length === 1 ? "1 venta, con fiados" : `${rent.ventas?.length ?? 0} ventas, con fiados`}
            />
            <Cifra titulo="Entró" valor={money.format(rent.recaudoReal ?? 0)} nota="Pagos y abonos de fiado" />
            <Cifra titulo="Gastos" valor={money.format(rent.totalGastos ?? 0)} nota="De caja y administrativos" />
          </dl>
        </div>
      )}

      <GraficaVentasGastos fi={inicioMes} ff={hoy} />
    </div>
  );
}

function Cifra({ titulo, valor, nota }: { titulo: string; valor: string; nota: string }) {
  return (
    <div className="flex items-center justify-between gap-3 p-4 sm:flex-col sm:items-start sm:justify-center sm:gap-1 sm:p-5">
      <dt className="font-semibold">
        {titulo}
        <span className="block text-sm font-normal tabular-nums text-pos-text/80">{nota}</span>
      </dt>
      <dd className="shrink-0 text-xl font-bold tabular-nums lg:text-2xl">{valor}</dd>
    </div>
  );
}
