import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { ErrorState, LoadingState } from "../shared/EstadosVista";
import { useCurrencyInput } from "../shared/hooks";
import { useTurnoStore } from "../shared/store/turnoStore";
import type { Turno } from "../shared/types";
import { numeroTurno } from "../shared/utils";
import { AvisoMeserosPendientes } from "./meseros/AvisoMeserosPendientes";
import { useMeserosPendientes } from "./meseros/useMeserosPendientes";
import { AvisoDomiciliosPendientes } from "./turnos/AvisoDomiciliosPendientes";
import { ConteoCaja } from "./turnos/ConteoCaja";
import { DesgloseTurno } from "./turnos/DesgloseTurno";
import { GananciaTurno } from "./turnos/GananciaTurno";
import { ModalConfirmarCierre } from "./turnos/ModalConfirmarCierre";

const EFECTIVO = { maxDigits: 9, allowZero: false };
const TRANSFERENCIAS = { maxDigits: 9, allowZero: true };

/** Cierre del turno: contar, revisar y confirmar. Sin turno abierto, el layout muestra la apertura. */
export function TurnosPage() {
  const qc = useQueryClient();
  const { turno: turnoGuardado, setTurno, setTurnoCerrado } = useTurnoStore();
  const efectivo = useCurrencyInput("", EFECTIVO);
  const transferencias = useCurrencyInput("", TRANSFERENCIAS);
  const [tocado, setTocado] = useState({ efectivo: false, transferencias: false });
  const [simulacion, setSimulacion] = useState<Turno | null>(null);
  const meserosPendientes = useMeserosPendientes();

  const turnoQ = useQuery({ queryKey: ["turno-activo-layout"], queryFn: () => posApi.getTurnoActivo(), refetchOnWindowFocus: true });
  const turno = turnoQ.data ?? turnoGuardado;
  const turnoId = turno?.id;

  const reporteQ = useQuery({
    queryKey: ["reporte-turno-activo", turnoId],
    queryFn: () => posApi.getReporteTurno(turnoId!),
    enabled: !!turnoId,
    refetchOnWindowFocus: true
  });
  const domiciliosQ = useQuery({
    queryKey: ["domicilios-list", "sin-despachar", turnoId],
    queryFn: () => posApi.getVentas({ turnoId, tipoVenta: "DOMICILIO", estado: "EN_PROCESO", page: 0, size: 1 }),
    enabled: !!turnoId,
    refetchInterval: 30_000
  });
  const domiciliosPendientes = domiciliosQ.data?.page?.totalElements ?? 0;

  useEffect(() => {
    if (turnoQ.data) setTurno(turnoQ.data);
  }, [turnoQ.data, setTurno]);

  const reporte = reporteQ.data;
  const esperadoEfectivo = Number(reporte?.cajaFisicaEsperada ?? turno?.esperado ?? turno?.montoInicial ?? 0);
  const esperadoTransferencias = Number(reporte?.transferenciasNetas ?? turno?.transferenciasNetas ?? 0);

  // Propone lo que dice el sistema, sin pisar lo que la caja ya escribió.
  // Un esperado negativo se propone como 0: el campo no admite signo.
  const { setValue: setEfectivo } = efectivo;
  const { setValue: setTransferencias } = transferencias;
  useEffect(() => {
    if (!tocado.efectivo) setEfectivo(String(Math.max(0, Math.round(esperadoEfectivo))));
  }, [tocado.efectivo, esperadoEfectivo, setEfectivo]);
  useEffect(() => {
    if (!tocado.transferencias) setTransferencias(String(Math.max(0, Math.round(esperadoTransferencias))));
  }, [tocado.transferencias, esperadoTransferencias, setTransferencias]);

  const simularM = useMutation({
    mutationFn: () => posApi.simularCierre(efectivo.numericValue, transferencias.numericValue),
    onSuccess: (data) => {
      cerrarM.reset();
      setSimulacion(data);
      qc.invalidateQueries({ queryKey: ["reporte-turno-activo", data.id] });
    },
    onError: () => {
      // Pudo entrar un domicilio o una venta de mesero: que aparezca su aviso
      qc.invalidateQueries({ queryKey: ["domicilios-list"] });
      meserosPendientes.refetch();
    }
  });
  const cerrarM = useMutation({
    // Se cierra con lo que se revisó en la simulación
    mutationFn: (observacion: string | undefined) =>
      posApi.cerrarTurno(Number(simulacion!.efectivoContado), Number(simulacion!.transferenciasVerificadas), observacion),
    onSuccess: setTurnoCerrado,
    onError: async () => {
      // El turno pudo cerrarse y perderse la respuesta (corte de red): si ya no hay turno abierto, se termina el cierre
      const activo = await posApi.getTurnoActivo().catch(() => turno);
      if (!activo && simulacion) setTurnoCerrado({ ...simulacion, estado: "CERRADO" });
    }
  });

  if (!turno) {
    return turnoQ.isError ? (
      <ErrorConReintento error={turnoQ.error} onReintentar={() => turnoQ.refetch()} />
    ) : (
      <LoadingState label="Cargando turno…" rows={4} />
    );
  }

  const apertura = new Date(turno.fechaApertura).toLocaleString("es-CO", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-pos-forest">Turno de caja</h1>
        <p className="text-sm text-pos-text/80">
          Turno #{numeroTurno(turno)}, abierto el {apertura} por {turno.usuario}
        </p>
      </div>

      <AvisoDomiciliosPendientes cantidad={domiciliosPendientes} />
      <AvisoMeserosPendientes cantidad={meserosPendientes.totalVentas} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ConteoCaja
          efectivo={efectivo}
          transferencias={transferencias}
          esperadoEfectivo={esperadoEfectivo}
          esperadoTransferencias={esperadoTransferencias}
          sinTocar={!tocado.efectivo && !tocado.transferencias}
          onTocar={(campo) => setTocado((t) => ({ ...t, [campo]: true }))}
          revisando={simularM.isPending}
          bloqueado={domiciliosPendientes > 0 || meserosPendientes.totalVentas > 0}
          error={simularM.error}
          onRevisar={() => simularM.mutate()}
        />
        <section aria-labelledby="titulo-desglose" className="card p-4 md:p-5">
          <h2 id="titulo-desglose" className="text-lg font-semibold text-pos-forest">
            Lo que debe haber
          </h2>
          <p className="mb-2 text-sm text-pos-text/80">Movimientos del turno hasta ahora.</p>
          {reporte ? (
            <DesgloseTurno turno={turno} reporte={reporte} />
          ) : reporteQ.isError ? (
            <ErrorConReintento error={reporteQ.error} onReintentar={() => reporteQ.refetch()} />
          ) : (
            <LoadingState label="Cargando movimientos…" rows={5} />
          )}
        </section>
      </div>

      {reporte && (
        <section aria-labelledby="titulo-ganancia" className="space-y-3">
          <div>
            <h2 id="titulo-ganancia" className="text-lg font-semibold text-pos-forest">
              Cuánto se ganó y cuánto se gastó
            </h2>
            <p className="text-sm text-pos-text/80">En este turno, sin contar la base de caja.</p>
          </div>
          <GananciaTurno reporte={reporte} />
        </section>
      )}

      {simulacion && (
        <ModalConfirmarCierre
          simulacion={simulacion}
          cerrando={cerrarM.isPending}
          error={cerrarM.error}
          onVolver={() => setSimulacion(null)}
          onCerrar={(observacion) => cerrarM.mutate(observacion)}
        />
      )}
    </div>
  );
}

function ErrorConReintento({ error, onReintentar }: { error: unknown; onReintentar: () => void }) {
  return (
    <div className="space-y-2">
      <ErrorState error={error} />
      <button type="button" className="btn-soft min-h-11" onClick={onReintentar}>
        Reintentar
      </button>
    </div>
  );
}
