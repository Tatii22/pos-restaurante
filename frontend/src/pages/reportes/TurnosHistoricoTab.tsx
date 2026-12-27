import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { DateRangePicker } from "../../shared/DateRangePicker";
import { EmptyState, ErrorState, LoadingState } from "../../shared/EstadosVista";
import { startOfMonth, today } from "../../shared/dateUtils";
import { fechaHoraCorta, money, numeroTurno } from "../../shared/utils";
import type { Turno } from "../../types";

function claseDiferencia(d: number) {
  return d === 0 ? "text-pos-forest" : d < 0 ? "text-pos-danger" : "text-pos-warning";
}

function BadgeEstado({ estado }: { estado: Turno["estado"] }) {
  return <span className={estado === "ABIERTO" ? "badge-info" : "badge-success"}>{estado === "ABIERTO" ? "Abierto" : "Cerrado"}</span>;
}

/** Reportes › Turnos: solo el histórico de turnos del rango. */
export function TurnosHistoricoTab() {
  const [fi, setFi] = useState(startOfMonth());
  const [ff, setFf] = useState(today());
  const turnosQ = useQuery({
    queryKey: ["reportes-turnos-rango", fi, ff],
    queryFn: () => posApi.getTurnosByRango(fi, ff)
  });
  const turnos = useMemo(
    () => [...(turnosQ.data || [])].sort((a, b) => new Date(b.fechaApertura).getTime() - new Date(a.fechaApertura).getTime()),
    [turnosQ.data]
  );

  return (
    <section className="card overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pos-border px-4 py-3">
        <h2 className="font-semibold text-pos-forest">Histórico de turnos</h2>
        <div className="w-full sm:max-w-xs">
          <DateRangePicker fi={fi} ff={ff} onRangeChange={(a, b) => { setFi(a); setFf(b); }} />
        </div>
      </div>
      {turnosQ.isLoading && <LoadingState label="Cargando turnos…" rows={4} className="p-4" />}
      {turnosQ.isError && <ErrorState error={turnosQ.error} className="m-4" />}
      {turnosQ.isSuccess && turnos.length === 0 && <EmptyState icon={CalendarClock} message="No hay turnos en ese rango de fechas." />}

      {turnos.length > 0 && (
        <>
          <div className="grid gap-2 p-4 md:hidden">
            {turnos.map((t) => {
              const d = Number(t.diferenciaTotal || 0);
              return (
                <div key={t.id} className="rounded-xl border border-pos-border p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Turno #{numeroTurno(t)}</span>
                    <BadgeEstado estado={t.estado} />
                  </div>
                  <p className="mt-1 text-xs text-pos-muted">
                    {fechaHoraCorta(t.fechaApertura)}
                    {t.fechaCierre ? ` → ${fechaHoraCorta(t.fechaCierre)}` : ""} · {t.usuario}
                  </p>
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                    <dt className="text-pos-muted">Recaudo</dt>
                    <dd className="text-right tabular-nums">{money.format(t.recaudoBruto || 0)}</dd>
                    <dt className="text-pos-muted">Gastos caja</dt>
                    <dd className="text-right tabular-nums">{money.format(t.totalGastos || 0)}</dd>
                    <dt className="text-pos-muted">Diferencia</dt>
                    <dd className={`text-right font-semibold tabular-nums ${claseDiferencia(d)}`}>{money.format(d)}</dd>
                  </dl>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="th">Turno</th>
                  <th className="th">Apertura</th>
                  <th className="th">Cierre</th>
                  <th className="th">Usuario</th>
                  <th className="th">Estado</th>
                  <th className="th-num">Recaudo</th>
                  <th className="th-num">Gastos caja</th>
                  <th className="th-num">Gastos admin</th>
                  <th className="th-num">Efectivo</th>
                  <th className="th-num">Transferencia</th>
                  <th className="th-num">Diferencia</th>
                </tr>
              </thead>
              <tbody>
                {turnos.map((t) => {
                  const d = Number(t.diferenciaTotal || 0);
                  return (
                    <tr key={t.id} className="border-t border-pos-border hover:bg-pos-bg/80">
                      <td className="td whitespace-nowrap font-medium">#{numeroTurno(t)}</td>
                      <td className="td whitespace-nowrap tabular-nums text-pos-muted">{fechaHoraCorta(t.fechaApertura)}</td>
                      <td className="td whitespace-nowrap tabular-nums text-pos-muted">{t.fechaCierre ? fechaHoraCorta(t.fechaCierre) : "—"}</td>
                      <td className="td">{t.usuario}</td>
                      <td className="td"><BadgeEstado estado={t.estado} /></td>
                      <td className="td-monto">{money.format(t.recaudoBruto || 0)}</td>
                      <td className="td-monto">{money.format(t.totalGastos || 0)}</td>
                      <td className="td-monto">{money.format(t.totalGastosAdmin || 0)}</td>
                      <td className="td-monto text-pos-muted">{money.format(t.efectivoOperativo || 0)}</td>
                      <td className="td-monto text-pos-muted">{money.format(t.transferenciasOperativas || 0)}</td>
                      <td className={`td-monto font-semibold ${claseDiferencia(d)}`}>{money.format(d)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
