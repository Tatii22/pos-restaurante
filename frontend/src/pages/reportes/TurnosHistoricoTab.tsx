import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { DateRangePicker } from "../../shared/DateRangePicker";
import { EmptyState, ErrorConReintento, LoadingState } from "../../shared/EstadosVista";
import { startOfMonth, today } from "../../shared/dateUtils";
import { dineroConSigno, fechaHoraCorta, money, numeroTurno } from "../../shared/utils";
import type { Turno } from "../../types";
import { ModalDetalleTurno } from "./ModalDetalleTurno";

/** Dice con palabras si la caja cuadró; mientras el turno está abierto no se sabe. */
function Cuadre({ turno }: { turno: Turno }) {
  const d = Number(turno.diferenciaTotal || 0);
  if (turno.estado === "ABIERTO") return <span className="text-pos-text/80">Sin cerrar</span>;
  if (d === 0) return <span className="font-semibold text-pos-forest">Cuadró</span>;
  return (
    <span className={`font-semibold tabular-nums ${d < 0 ? "text-pos-danger" : "text-pos-warningDark"}`}>
      {d < 0 ? "Faltó" : "Sobró"} {money.format(Math.abs(d))}
    </span>
  );
}

/** Gastos de caja y administrativos hechos durante el turno. */
function gastado(t: Turno): number {
  return Number(t.totalGastos || 0) + Number(t.totalGastosAdmin || 0);
}

function Ganancia({ turno }: { turno: Turno }) {
  const valor = Number(turno.recaudoBruto || 0) - gastado(turno);
  return <span className={`font-semibold tabular-nums ${valor < 0 ? "text-pos-danger" : "text-pos-forest"}`}>{dineroConSigno(valor)}</span>;
}

function BadgeEstado({ estado }: { estado: Turno["estado"] }) {
  return <span className={estado === "ABIERTO" ? "badge-success" : "badge-neutral"}>{estado === "ABIERTO" ? "Abierto" : "Cerrado"}</span>;
}

/** Reportes › Turnos: histórico de turnos del rango; cada uno abre su detalle. */
export function TurnosHistoricoTab() {
  const [fi, setFi] = useState(startOfMonth());
  const [ff, setFf] = useState(today());
  const [detalle, setDetalle] = useState<Turno | null>(null);
  const turnosQ = useQuery({
    queryKey: ["reportes-turnos-rango", fi, ff],
    queryFn: () => posApi.getTurnosByRango(fi, ff)
  });
  const turnos = useMemo(
    () => [...(turnosQ.data || [])].sort((a, b) => new Date(b.fechaApertura).getTime() - new Date(a.fechaApertura).getTime()),
    [turnosQ.data]
  );

  return (
    <div className="space-y-4">
      <div className="sm:max-w-xs">
        <DateRangePicker fi={fi} ff={ff} onRangeChange={(a, b) => { setFi(a); setFf(b); }} />
      </div>
      {turnosQ.isLoading && <LoadingState label="Cargando turnos…" rows={6} />}
      {turnosQ.isError && <ErrorConReintento error={turnosQ.error} onReintentar={() => turnosQ.refetch()} cargando={turnosQ.isFetching} />}
      {turnosQ.isSuccess && turnos.length === 0 && (
        <div className="card">
          <EmptyState icon={CalendarClock} message="No hubo turnos en esas fechas." />
        </div>
      )}

      {turnos.length > 0 && (
        <>
          <div className="grid gap-3 md:grid-cols-2 lg:hidden">
            {turnos.map((t) => (
                <div key={t.id} className="card p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Turno #{numeroTurno(t)}</span>
                    <BadgeEstado estado={t.estado} />
                  </div>
                  <p className="mt-1 text-xs text-pos-text/80">
                    {fechaHoraCorta(t.fechaApertura)}
                    {t.fechaCierre ? ` → ${fechaHoraCorta(t.fechaCierre)}` : ""} · {t.usuario}
                  </p>
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                    <dt className="text-pos-text/80">Entró</dt>
                    <dd className="text-right tabular-nums">{money.format(t.recaudoBruto || 0)}</dd>
                    <dt className="text-pos-text/80">Se gastó</dt>
                    <dd className="text-right tabular-nums">{money.format(gastado(t))}</dd>
                    <dt className="text-pos-text/80">Ganancia</dt>
                    <dd className="text-right"><Ganancia turno={t} /></dd>
                    <dt className="text-pos-text/80">Caja</dt>
                    <dd className="text-right"><Cuadre turno={t} /></dd>
                  </dl>
                  <button type="button" className="btn-soft mt-3 min-h-11 w-full" aria-label={`Ver detalle del turno ${numeroTurno(t)}`} onClick={() => setDetalle(t)}>
                    Ver detalle
                  </button>
                </div>
            ))}
          </div>

          <div className="card hidden overflow-x-auto lg:block">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="th">Turno</th>
                  <th className="th">Apertura</th>
                  <th className="th">Cierre</th>
                  <th className="th">Quién</th>
                  <th className="th">Estado</th>
                  <th className="th-num">Entró</th>
                  <th className="th-num">Se gastó</th>
                  <th className="th-num">Ganancia</th>
                  <th className="th-num">Caja</th>
                  <th className="th"><span className="sr-only">Detalle</span></th>
                </tr>
              </thead>
              <tbody>
                {turnos.map((t) => (
                    <tr key={t.id} className="border-t border-pos-border hover:bg-pos-bg/80">
                      <td className="td whitespace-nowrap font-medium">#{numeroTurno(t)}</td>
                      <td className="td whitespace-nowrap tabular-nums text-pos-text/80">{fechaHoraCorta(t.fechaApertura)}</td>
                      <td className="td whitespace-nowrap tabular-nums text-pos-text/80">{t.fechaCierre ? fechaHoraCorta(t.fechaCierre) : "—"}</td>
                      <td className="td">{t.usuario}</td>
                      <td className="td"><BadgeEstado estado={t.estado} /></td>
                      <td className="td-monto">{money.format(t.recaudoBruto || 0)}</td>
                      <td className="td-monto">{money.format(gastado(t))}</td>
                      <td className="td-monto"><Ganancia turno={t} /></td>
                      <td className="td-monto"><Cuadre turno={t} /></td>
                      <td className="py-1 pr-3 text-right">
                        <button type="button" className="btn-ghost min-h-11 whitespace-nowrap" aria-label={`Ver detalle del turno ${numeroTurno(t)}`} onClick={() => setDetalle(t)}>
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {detalle && <ModalDetalleTurno turno={detalle} onClose={() => setDetalle(null)} />}
    </div>
  );
}
