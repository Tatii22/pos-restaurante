import { useQuery } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { ErrorConReintento, LoadingState } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import { fechaHoraCorta, numeroTurno } from "../../shared/utils";
import type { Turno } from "../../types";
import { GananciaTurno } from "../turnos/GananciaTurno";

/** Lo que se ganó y se gastó en un turno del histórico. */
export function ModalDetalleTurno({ turno, onClose }: { turno: Turno; onClose: () => void }) {
  const reporteQ = useQuery({ queryKey: ["reporte-turno", turno.id], queryFn: () => posApi.getReporteTurno(turno.id), staleTime: 0 });
  return (
    <ModalBase titulo={`Turno #${numeroTurno(turno)}`} idTitulo="titulo-detalle-turno" ancho="max-w-4xl" onClose={onClose} conBotonCerrar>
      <p className="mb-4 text-sm tabular-nums text-pos-text/80">
        {turno.usuario}, {fechaHoraCorta(turno.fechaApertura)}
        {turno.fechaCierre ? ` a ${fechaHoraCorta(turno.fechaCierre)}` : ", sigue abierto"}
      </p>
      {turno.observacionCierre && (
        <p className="mb-4 break-words rounded-xl bg-pos-warningSoft px-4 py-3 text-sm">
          <span className="font-semibold">Observación al cerrar:</span> {turno.observacionCierre}
        </p>
      )}
      {reporteQ.data ? (
        <GananciaTurno reporte={reporteQ.data} gastosAdmin={Number(turno.totalGastosAdmin ?? 0)} />
      ) : reporteQ.isError ? (
        <ErrorConReintento error={reporteQ.error} onReintentar={() => reporteQ.refetch()} cargando={reporteQ.isFetching} />
      ) : (
        <LoadingState label="Cargando turno…" rows={6} />
      )}
    </ModalBase>
  );
}
