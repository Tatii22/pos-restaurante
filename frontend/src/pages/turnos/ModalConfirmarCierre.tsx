import { useState } from "react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import type { Turno } from "../../shared/types";
import { getErrorMessageExcept, getFieldError, money, numeroTurno } from "../../shared/utils";
import { describirDiferencia, dineroConSigno } from "./cierre";

type Props = {
  /** Respuesta de la simulación: el arqueo calculado por el backend, sin guardar. */
  simulacion: Turno;
  cerrando: boolean;
  error: unknown;
  onVolver: () => void;
  onCerrar: (observacion: string | undefined) => void;
};

/** Paso 2 del cierre: revisar el arqueo y confirmar. */
export function ModalConfirmarCierre({ simulacion: s, cerrando, error, onVolver, onCerrar }: Props) {
  const [observacion, setObservacion] = useState("");
  const total = Number(s.diferenciaTotal ?? 0);
  const diferencia = describirDiferencia(total);
  const obligatoria = s.umbralDescuadre != null && Math.abs(total) > s.umbralDescuadre;
  const falta = obligatoria && !observacion.trim();
  const filas = [
    { titulo: "Efectivo", sistema: s.esperado, contado: s.efectivoContado, dif: s.diferenciaEfectivo },
    { titulo: "Transferencias", sistema: s.transferenciasNetas, contado: s.transferenciasVerificadas, dif: s.diferenciaTransferencias },
    { titulo: "Total", sistema: s.totalOperativoTurno, contado: s.totalVerificado, dif: s.diferenciaTotal }
  ];

  return (
    <ModalBase titulo={`¿Cerrar el turno #${numeroTurno(s)}?`} idTitulo="titulo-confirmar-cierre" ancho="max-w-lg" onClose={cerrando ? undefined : onVolver}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!cerrando && !falta) onCerrar(observacion.trim() || undefined);
        }}
      >
        <p className="mt-1 text-sm text-pos-text/80">
          No se puede deshacer. Saldrás de la sesión y los meseros del día perderán el acceso.
        </p>
        <p className={`mt-4 rounded-xl px-4 py-3 text-center text-2xl font-bold tabular-nums ${diferencia.clase} ${total === 0 ? "bg-pos-accentSoft" : total < 0 ? "bg-pos-dangerSoft" : "bg-pos-warningSoft"}`}>
          {total === 0 ? "La caja cuadra" : diferencia.texto}
        </p>

        <ul className="mt-3 divide-y divide-pos-border text-sm">
          {filas.map((f) => {
            const d = describirDiferencia(Number(f.dif ?? 0));
            return (
              <li key={f.titulo} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-semibold">{f.titulo}</p>
                  <p className="text-xs tabular-nums text-pos-text/80">
                    <span className="mr-3 inline-block">Sistema {dineroConSigno(Number(f.sistema ?? 0))}</span>
                    <span className="inline-block">Contado {money.format(Number(f.contado ?? 0))}</span>
                  </p>
                </div>
                <span className={`whitespace-nowrap font-semibold tabular-nums ${d.clase}`}>{d.texto}</span>
              </li>
            );
          })}
        </ul>

        <label className="label mt-3" htmlFor="cierre-observacion">
          Observación {obligatoria ? "(obligatoria)" : "(opcional)"}
        </label>
        <p id="cierre-observacion-ayuda" className="mb-1 text-xs text-pos-text/80">
          {obligatoria
            ? `Explica la diferencia: es de más de ${money.format(s.umbralDescuadre!)}.`
            : "Queda guardada con el cierre."}
        </p>
        <textarea
          id="cierre-observacion"
          className="input w-full resize-none"
          rows={2}
          maxLength={500}
          required={obligatoria}
          value={observacion}
          onChange={(e) => setObservacion(e.target.value)}
          aria-describedby="cierre-observacion-ayuda cierre-observacion-error"
        />
        <FieldError id="cierre-observacion-error" message={getFieldError(error, "observacionCierre")} />
        {!!error && <ErrorState className="mt-3" message={getErrorMessageExcept(error, ["observacionCierre"])} />}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn-soft order-last min-h-11 sm:order-none" onClick={onVolver} disabled={cerrando}>
            Volver a contar
          </button>
          <button type="submit" className="btn-primary min-h-11" disabled={cerrando || falta}>
            {cerrando ? "Cerrando…" : "Cerrar turno"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
