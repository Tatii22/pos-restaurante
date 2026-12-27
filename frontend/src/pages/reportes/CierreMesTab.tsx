import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { ErrorConReintento, ErrorState, LoadingState } from "../../shared/EstadosVista";
import { lastDayOfMonth } from "../../shared/dateUtils";
import { money } from "../../shared/utils";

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

  const cargando = ventasQ.isLoading || rentQ.isLoading;
  const errorDatos = ventasQ.error || rentQ.error;
  const errorArchivo = pdfM.error || xlsM.error;
  // Solo meses que ya empezaron
  const mesesDelAnio = anio === ahora.getFullYear() ? MESES.slice(0, ahora.getMonth() + 1) : MESES;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-pos-forest">Informe de {MESES[mes].toLowerCase()} de {anio}</h2>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <select aria-label="Mes" className="input min-h-11 sm:w-auto" value={mes} onChange={(e) => setMes(Number(e.target.value))}>
            {mesesDelAnio.map((m, i) => (
              <option key={m} value={i}>{m}</option>
            ))}
          </select>
          <select
            aria-label="Año"
            className="input min-h-11 sm:w-auto"
            value={anio}
            onChange={(e) => {
              const nuevo = Number(e.target.value);
              setAnio(nuevo);
              if (nuevo === ahora.getFullYear()) setMes((m) => Math.min(m, ahora.getMonth()));
            }}
          >
            {Array.from({ length: 5 }, (_, i) => ahora.getFullYear() - i).map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <button type="button" className="btn-soft min-h-11" onClick={() => pdfM.mutate()} aria-busy={pdfM.isPending} disabled={pdfM.isPending}>
            <FileDown size={18} />
            {pdfM.isPending ? "Generando…" : "PDF"}
          </button>
          <button type="button" className="btn-soft min-h-11" onClick={() => xlsM.mutate()} aria-busy={xlsM.isPending} disabled={xlsM.isPending}>
            <FileSpreadsheet size={18} />
            {xlsM.isPending ? "Generando…" : "Excel"}
          </button>
        </div>
      </div>

      {errorArchivo && <ErrorState error={errorArchivo} />}
      {errorDatos && (
        <ErrorConReintento
          error={errorDatos}
          onReintentar={() => {
            ventasQ.refetch();
            rentQ.refetch();
          }}
          cargando={ventasQ.isFetching || rentQ.isFetching}
        />
      )}
      {cargando && <LoadingState label="Cargando cierre de mes…" rows={3} />}

      {rent && ventas && (
        <>
          <div className={`grid gap-3 sm:grid-cols-2 ${diferencia !== 0 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
            <Tarjeta
              titulo={ganancia < 0 ? "Pérdida del mes" : "Ganancia del mes"}
              valor={ganancia}
              nota="Dinero recibido menos gastos"
              clase={ganancia < 0 ? "text-pos-danger" : "text-pos-forest"}
            />
            <Tarjeta titulo="Dinero recibido" valor={rent.recaudoReal ?? 0} nota="Pagos de ventas y abonos de fiado" />
            <Tarjeta titulo="Gastos" valor={rent.totalGastos} nota="De caja y administrativos" />
            {/* Solo aporta información si hubo descuadres de caja */}
            {diferencia !== 0 && (
              <Tarjeta
                titulo="Con las diferencias de caja"
                valor={ganancia + diferencia}
                nota={`${diferencia < 0 ? "Faltaron" : "Sobraron"} ${money.format(Math.abs(diferencia))} en caja`}
              />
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
                clase={diferencia === 0 ? "" : diferencia < 0 ? "text-pos-danger" : "text-pos-warningDark"}
              />
            </dl>
          </section>
        </>
      )}
    </div>
  );
}

function Tarjeta({ titulo, valor, nota, clase = "" }: { titulo: string; valor: number; nota: string; clase?: string }) {
  return (
    <div className="card p-4">
      <p className="font-semibold">{titulo}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${clase}`}>{money.format(valor)}</p>
      <p className="mt-1 text-sm tabular-nums text-pos-text/80">{nota}</p>
    </div>
  );
}

function Fila({ etiqueta, valor, ayuda, clase = "" }: { etiqueta: string; valor: string; ayuda?: string; clase?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-pos-border px-4 py-3 sm:odd:border-r">
      <dt>
        <span className="text-pos-text">{etiqueta}</span>
        {ayuda && <span className="block text-xs text-pos-text/80">{ayuda}</span>}
      </dt>
      <dd className={`whitespace-nowrap font-semibold tabular-nums ${clase}`}>{valor}</dd>
    </div>
  );
}
