import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bar, Doughnut } from "react-chartjs-2";
import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from "chart.js";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { CustomSelect } from "../../shared/CustomSelect";
import { EmptyState, ErrorState, LoadingState } from "../../shared/EstadosVista";
import { lastDayOfMonth } from "../../shared/dateUtils";
import { COLOR_GRAFICA, opcionesBarrasMoneda } from "../../shared/graficas";
import { money } from "../../shared/utils";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Reportes › Cierre de mes: el informe consolidado del mes y su exportación (PDF/Excel). */
export function CierreMesTab() {
  const ahora = new Date();
  const [mes, setMes] = useState(ahora.getMonth());
  const [anio, setAnio] = useState(ahora.getFullYear());
  const mm = String(mes + 1).padStart(2, "0");
  const inicio = `${anio}-${mm}-01`;
  const fin = `${anio}-${mm}-${String(lastDayOfMonth(anio, mes + 1)).padStart(2, "0")}`;
  const archivo = `informe_cierre_${MESES[mes].toLowerCase()}_${anio}`;

  const ventasQ = useQuery({ queryKey: ["reportes-ventas-ci", inicio, fin], queryFn: () => posApi.getReporteVentas(inicio, fin) });
  const rentQ = useQuery({ queryKey: ["reportes-rentabilidad-ci", inicio, fin], queryFn: () => posApi.getReporteRentabilidad(inicio, fin) });
  const pdfM = useMutation({ mutationFn: () => posApi.exportRentabilidadPdf(inicio, fin), onSuccess: (b) => descargar(b, `${archivo}.pdf`) });
  const xlsM = useMutation({ mutationFn: () => posApi.exportRentabilidadExcel(inicio, fin), onSuccess: (b) => descargar(b, `${archivo}.xlsx`) });

  const rent = rentQ.data;
  const ventas = ventasQ.data;
  const diferencia = Number(rent?.diferenciaAcumulada ?? 0);
  const ganancia = Number(rent?.gananciaNeta ?? 0);

  const distribucion = useMemo(() => {
    if (!rent) return null;
    const datos = [Number(rent.totalVentasEfectivo || 0), Number(rent.totalVentasTransferencia || 0)];
    if (datos.every((v) => v === 0)) return null;
    return {
      labels: ["Efectivo", "Transferencia"],
      datasets: [{ data: datos, backgroundColor: [COLOR_GRAFICA.accent, COLOR_GRAFICA.forest], borderWidth: 0 }]
    };
  }, [rent]);

  const flujo = useMemo(() => {
    if (!rent) return null;
    const etiquetas = ["Ingresos", "Gastos", "Ganancia"];
    const datos = [Number(rent.recaudoReal || 0), Number(rent.totalGastos || 0), ganancia];
    const colores = [COLOR_GRAFICA.accent, COLOR_GRAFICA.danger, COLOR_GRAFICA.forest];
    if (diferencia !== 0) {
      etiquetas.push("Diferencias de caja");
      datos.push(diferencia);
      colores.push(COLOR_GRAFICA.warning);
    }
    return { labels: etiquetas, datasets: [{ label: "Flujo del mes", data: datos, backgroundColor: colores, borderRadius: 4 }] };
  }, [rent, ganancia, diferencia]);

  const cargando = ventasQ.isLoading || rentQ.isLoading;
  const error = ventasQ.error || rentQ.error || pdfM.error || xlsM.error;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-pos-forest">Informe de {MESES[mes].toLowerCase()} {anio}</h2>
          <p className="text-sm text-pos-muted">Resumen consolidado para exportar en PDF o Excel.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            className="w-36"
            value={String(mes)}
            onChange={(v) => setMes(Number(v))}
            options={MESES.map((m, i) => ({ value: String(i), label: m }))}
          />
          <CustomSelect
            className="w-28"
            value={String(anio)}
            onChange={(v) => setAnio(Number(v))}
            options={Array.from({ length: 5 }, (_, i) => ahora.getFullYear() - 2 + i).map((y) => ({ value: String(y), label: String(y) }))}
          />
          <button className="btn-soft inline-flex items-center gap-2" onClick={() => pdfM.mutate()} aria-busy={pdfM.isPending} disabled={pdfM.isPending}>
            <FileDown size={18} />
            {pdfM.isPending ? "Generando…" : "PDF"}
          </button>
          <button className="btn-soft inline-flex items-center gap-2" onClick={() => xlsM.mutate()} aria-busy={xlsM.isPending} disabled={xlsM.isPending}>
            <FileSpreadsheet size={18} />
            {xlsM.isPending ? "Generando…" : "Excel"}
          </button>
        </div>
      </div>

      {error && <ErrorState error={error} />}
      {cargando && <LoadingState label="Cargando cierre de mes…" rows={3} />}

      {rent && ventas && (
        <>
          <div className={`grid gap-3 sm:grid-cols-2 ${diferencia !== 0 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
            <Tarjeta titulo="Dinero recibido" valor={rent.recaudoReal ?? 0} nota="Pagos de ventas y abonos a fiados" />
            <Tarjeta titulo="Gastos" valor={rent.totalGastos} nota="Caja + administrativos" />
            <div className="rounded-2xl bg-pos-accent p-4 text-white shadow-pos">
              <p className="text-sm font-semibold">Ganancia neta del mes</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{money.format(ganancia)}</p>
              <p className="mt-1 text-xs text-white/85">Dinero recibido − gastos</p>
            </div>
            {/* Solo aporta información si hubo descuadres de caja */}
            {diferencia !== 0 && (
              <div className={`card p-4 ${diferencia < 0 ? "border-pos-danger/30 bg-pos-dangerSoft" : "border-pos-warning/30 bg-pos-warningSoft"}`}>
                <p className={`text-sm font-semibold ${diferencia < 0 ? "text-pos-danger" : "text-pos-warning"}`}>Resultado real ajustado</p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-pos-text">{money.format(ganancia + diferencia)}</p>
                <p className="mt-1 text-xs text-pos-text">
                  Ganancia {diferencia < 0 ? "menos" : "más"} {money.format(Math.abs(diferencia))} de {diferencia < 0 ? "faltantes" : "sobrantes"} de caja.
                </p>
              </div>
            )}
          </div>

          <section className="card overflow-hidden p-0">
            <h3 className="border-b border-pos-border px-4 py-3 font-semibold text-pos-forest">Detalle del mes</h3>
            <dl className="grid text-sm sm:grid-cols-2">
              <Fila etiqueta="Ventas realizadas" valor={String(ventas.totalVentas)} />
              <Fila etiqueta="Descuentos" valor={money.format(ventas.totalDescuentos || 0)} />
              <Fila etiqueta="Recibido en efectivo" valor={money.format(rent.totalVentasEfectivo || 0)} />
              <Fila etiqueta="Recibido por transferencia" valor={money.format(rent.totalVentasTransferencia || 0)} />
              <Fila etiqueta="Fiado generado en el período" valor={money.format(ventas.carteraGenerada || 0)} ayuda="Ventas a crédito hechas este mes" />
              <Fila
                etiqueta="Cartera total pendiente"
                valor={money.format(ventas.carteraPendienteTotal || 0)}
                ayuda="Lo que deben todos los clientes hoy, de cualquier mes"
              />
              <Fila
                etiqueta="Diferencias de caja"
                valor={money.format(diferencia)}
                clase={diferencia === 0 ? "" : diferencia < 0 ? "text-pos-danger" : "text-pos-warning"}
              />
            </dl>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <section className="card p-4 md:p-6">
              <h3 className="font-semibold text-pos-forest">Distribución de ingresos</h3>
              <p className="mb-4 text-xs text-pos-muted">Método de pago del dinero recibido</p>
              {distribucion ? (
                <div className="mx-auto w-full max-w-[220px]">
                  <Doughnut data={distribucion} />
                </div>
              ) : (
                <EmptyState message="Sin ingresos este mes." />
              )}
            </section>
            <section className="card p-4 md:p-6">
              <h3 className="font-semibold text-pos-forest">Flujo del mes</h3>
              <p className="mb-4 text-xs text-pos-muted">Ingresos, gastos y ganancia</p>
              {flujo && (
                <div className="h-64">
                  <Bar data={flujo} options={{ ...opcionesBarrasMoneda(), plugins: { ...opcionesBarrasMoneda().plugins, legend: { display: false } } }} />
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Tarjeta({ titulo, valor, nota }: { titulo: string; valor: number; nota: string }) {
  return (
    <div className="card p-4">
      <p className="text-sm text-pos-muted">{titulo}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{money.format(valor)}</p>
      <p className="mt-1 text-xs text-pos-muted">{nota}</p>
    </div>
  );
}

function Fila({ etiqueta, valor, ayuda, clase = "" }: { etiqueta: string; valor: string; ayuda?: string; clase?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-pos-border px-4 py-3 sm:odd:border-r">
      <dt>
        <span className="text-pos-text">{etiqueta}</span>
        {ayuda && <span className="block text-xs text-pos-muted">{ayuda}</span>}
      </dt>
      <dd className={`whitespace-nowrap font-semibold tabular-nums ${clase}`}>{valor}</dd>
    </div>
  );
}
