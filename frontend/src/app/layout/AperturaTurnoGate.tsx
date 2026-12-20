import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { getErrorMessageExcept, getFieldError } from "../../shared/utils";
import type { ArranqueCajaState } from "./useArranqueCaja";

/** Bloqueo de inicio de jornada: la caja debe abrir turno para continuar. */
export function AperturaTurnoGate({ arranque }: { arranque: ArranqueCajaState }) {
  const { montoInicial, setMontoInicial, montoInicialValido, openTurnoM } = arranque;

  return (
    <div className="grid min-h-[70vh] place-items-center">
      <div className="card w-full max-w-xl p-6 text-center">
        <p className="text-xs uppercase tracking-wide text-pos-muted">Inicio de jornada</p>
        <h2 className="mt-2 text-2xl font-bold">Debes abrir turno para continuar</h2>
        <p className="mt-3 text-sm text-pos-muted">Hasta abrir turno no se muestran las opciones de caja.</p>
        <div className="mt-4 grid gap-2">
          <input
            className="input"
            value={montoInicial ? Number(montoInicial).toLocaleString("es-CO") : ""}
            onChange={(e) => setMontoInicial(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            placeholder="Monto inicial"
            aria-label="Monto inicial"
            aria-describedby="layout-monto-error"
          />
          <FieldError
            id="layout-monto-error"
            message={!montoInicialValido ? "El monto inicial debe ser mayor a 0." : getFieldError(openTurnoM.error, "montoInicial")}
          />
          <button
            className="btn-primary py-3 text-base"
            onClick={() => openTurnoM.mutate()}
            disabled={openTurnoM.isPending || !montoInicialValido}
          >
            {openTurnoM.isPending ? "Abriendo…" : "Abrir turno"}
          </button>
          {openTurnoM.isError && <ErrorState message={getErrorMessageExcept(openTurnoM.error, ["montoInicial"])} />}
        </div>
      </div>
    </div>
  );
}
