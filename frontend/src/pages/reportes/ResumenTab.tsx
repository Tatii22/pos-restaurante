import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { DateRangePicker } from "../../shared/DateRangePicker";
import { DetalleGanancia, type Renglon } from "../../shared/DetalleGanancia";
import { ErrorConReintento, LoadingState } from "../../shared/EstadosVista";
import { GraficasGanancia } from "../../shared/GraficasGanancia";
import { GraficaVentasGastos } from "../../shared/GraficaVentasGastos";
import { startOfMonth, today } from "../../shared/dateUtils";
import { money } from "../../shared/utils";
import type { GastoReporte } from "../../types";

/** Un renglón por tipo de gasto, del que más pesa al que menos, con sus gastos adentro. */
function gastosPorTipo(gastos: GastoReporte[], totalGastos: number): Renglon[] {
  const tipos = new Map<string, GastoReporte[]>();
  gastos.forEach((g) => {
    const tipo = g.tipo || "Sin tipo";
    tipos.set(tipo, [...(tipos.get(tipo) ?? []), g]);
  });
  const renglones: Renglon[] = [...tipos].map(([tipo, lista]) => ({
    id: tipo,
    nombre: tipo,
    monto: lista.reduce((t, g) => t + Number(g.monto || 0), 0),
    nota: lista.length === 1 ? "1 gasto" : `${lista.length} gastos`,
    partes: [...lista]
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .map((g) => ({
        id: `${g.origen}-${g.id}`,
        nombre: g.descripcion,
        monto: Number(g.monto || 0),
        nota: `${g.fecha.slice(8, 10)}/${g.fecha.slice(5, 7)} · ${g.origen === "ADMIN" ? "Administrativo" : "De caja"}`
      }))
  }));
  renglones.sort((a, b) => b.monto - a.monto);
  // Un gasto administrativo cuenta el día en que se registró, aunque su fecha sea otra
  const ajuste = totalGastos - renglones.reduce((t, r) => t + r.monto, 0);
  if (Math.round(ajuste) !== 0) {
    renglones.push({ id: "ajuste", nombre: "Ajuste por fecha", monto: ajuste, nota: "Gastos registrados o eliminados en un día distinto al de su fecha" });
  }
  return renglones;
}

/** Reportes › Resumen: cuánto se ganó y cuánto se gastó en las fechas, con sus gráficas. */
export function ResumenTab() {
  const [fi, setFi] = useState(startOfMonth());
  const [ff, setFf] = useState(today());
  const rentQ = useQuery({ queryKey: ["reportes-rentabilidad", fi, ff], queryFn: () => posApi.getReporteRentabilidad(fi, ff) });
  // Misma clave que la pestaña Ventas: aporta los abonos y lo fiado sin cobrar
  const ventasQ = useQuery({ queryKey: ["reportes-ventas-detalle", fi, ff], queryFn: () => posApi.getReporteVentas(fi, ff) });
  const rent = rentQ.data;
  const ventas = ventasQ.data;
  const gastos = useMemo(() => (rent ? gastosPorTipo(rent.gastos ?? [], Number(rent.totalGastos || 0)) : []), [rent]);
  const error = rentQ.error || ventasQ.error;

  const efectivo = Number(rent?.totalVentasEfectivo ?? 0);
  const transferencia = Number(rent?.totalVentasTransferencia ?? 0);
  const abonos = Number(ventas?.totalAbonos ?? 0);
  const sinCobrar = Number(ventas?.carteraPendiente ?? 0);
  const entradas: Renglon[] = [
    { id: "ve", nombre: "Ventas en efectivo", monto: efectivo - Number(ventas?.totalAbonosEfectivo ?? 0) },
    { id: "vt", nombre: "Ventas por transferencia", monto: transferencia - Number(ventas?.totalAbonosTransferencia ?? 0) }
  ];
  if (abonos) entradas.push({ id: "ab", nombre: "Abonos de fiado", monto: abonos });

  return (
    <div className="space-y-4">
      <div className="sm:max-w-xs">
        <DateRangePicker fi={fi} ff={ff} onRangeChange={(a, b) => { setFi(a); setFf(b); }} />
      </div>

      {error ? (
        <ErrorConReintento
          error={error}
          onReintentar={() => {
            if (rentQ.isError) rentQ.refetch();
            if (ventasQ.isError) ventasQ.refetch();
          }}
          cargando={rentQ.isFetching || ventasQ.isFetching}
        />
      ) : !rent || !ventas ? (
        <LoadingState label="Cargando resumen…" rows={6} />
      ) : (
        <>
          <GraficasGanancia
            entro={efectivo + transferencia}
            gastado={Number(rent.totalGastos || 0)}
            efectivo={efectivo}
            transferencia={transferencia}
          />
          <DetalleGanancia
            entradas={entradas}
            gastos={gastos}
            entro={efectivo + transferencia}
            gastado={Number(rent.totalGastos || 0)}
            sinGastos="No hubo gastos en esas fechas."
            nota="Lo que entró menos los gastos de caja y administrativos"
            notaEntradas={sinCobrar > 0 ? `Aparte hay ${money.format(sinCobrar)} fiados en estas fechas que no han pagado.` : undefined}
          />
        </>
      )}
      {/* Con un solo día no hay nada que comparar */}
      {fi !== ff && <GraficaVentasGastos fi={fi} ff={ff} />}
    </div>
  );
}
