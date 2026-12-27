import { useState } from "react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { today } from "../../shared/dateUtils";
import { useCurrencyInput } from "../../shared/hooks";
import type { TipoGasto } from "../../shared/types";
import { getErrorMessageExcept, getFieldError, money } from "../../shared/utils";

const CAMPOS_GASTO = ["fecha", "tipoGastoId", "montoEfectivo", "montoTransferencia", "descripcion"];
/** Largo de la columna `descripcion` en gastos_admin y gastos_caja. */
const MAX_DESCRIPCION = { admin: 150, caja: 255 };
const MONTO = { maxDigits: 9, allowZero: true };

export type NuevoGasto = {
  fecha: string;
  descripcion: string;
  montoEfectivo: number;
  montoTransferencia: number;
  tipoGastoId: number;
};

type Props = {
  /** El ADMIN elige la fecha; los gastos de caja quedan con la hora actual. */
  conFecha: boolean;
  tipos: TipoGasto[];
  cargandoTipos: boolean;
  errorTipos: boolean;
  onReintentarTipos: () => void;
  guardando: boolean;
  error: unknown;
  /** `limpiar` vacía el formulario: se llama cuando el gasto quedó guardado. */
  onRegistrar: (gasto: NuevoGasto, limpiar: () => void) => void;
};

export function FormularioGasto({ conFecha, tipos, cargandoTipos, errorTipos, onReintentarTipos, guardando, error, onRegistrar }: Props) {
  const [fecha, setFecha] = useState(today);
  const [tipoId, setTipoId] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const efectivo = useCurrencyInput("", MONTO);
  const transferencia = useCurrencyInput("", MONTO);
  const total = efectivo.numericValue + transferencia.numericValue;
  const completo = !!tipoId && !!descripcion.trim() && total > 0 && (!conFecha || !!fecha);

  function limpiar() {
    // La fecha se conserva: es común registrar varios gastos del mismo día
    setTipoId("");
    setDescripcion("");
    efectivo.setValue("");
    transferencia.setValue("");
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!completo || guardando) return;
        onRegistrar(
          {
            fecha,
            descripcion: descripcion.trim(),
            montoEfectivo: efectivo.numericValue,
            montoTransferencia: transferencia.numericValue,
            tipoGastoId: Number(tipoId)
          },
          limpiar
        );
      }}
    >
      {conFecha && (
        <div>
          <label className="label" htmlFor="gasto-fecha">Fecha</label>
          <input
            id="gasto-fecha"
            type="date"
            className="input min-h-11"
            value={fecha}
            max={today()}
            onChange={(e) => setFecha(e.target.value)}
            aria-describedby="gasto-fecha-error"
          />
          <FieldError id="gasto-fecha-error" message={getFieldError(error, "fecha")} />
        </div>
      )}

      <div>
        <label className="label" htmlFor="gasto-tipo">Tipo de gasto</label>
        <select
          id="gasto-tipo"
          className="input min-h-11"
          value={tipoId}
          onChange={(e) => setTipoId(e.target.value)}
          disabled={cargandoTipos || errorTipos}
          aria-describedby="gasto-tipo-error"
        >
          <option value="">{cargandoTipos ? "Cargando…" : "Elige un tipo"}</option>
          {tipos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre}
            </option>
          ))}
        </select>
        <FieldError
          id="gasto-tipo-error"
          message={errorTipos ? "No se pudieron cargar los tipos de gasto." : getFieldError(error, "tipoGastoId")}
        />
        {errorTipos && (
          <button type="button" className="btn-ghost mt-2 min-h-11" onClick={onReintentarTipos}>
            Reintentar
          </button>
        )}
      </div>

      <div>
        <label className="label" htmlFor="gasto-descripcion">Descripción</label>
        <input
          id="gasto-descripcion"
          className="input min-h-11"
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Ej.: verduras para el almuerzo"
          maxLength={conFecha ? MAX_DESCRIPCION.admin : MAX_DESCRIPCION.caja}
          autoComplete="off"
          aria-describedby="gasto-descripcion-error"
        />
        <FieldError id="gasto-descripcion-error" message={getFieldError(error, "descripcion")} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <CampoMonto id="gasto-monto-efectivo" etiqueta="En efectivo" campo={efectivo} error={getFieldError(error, "montoEfectivo")} />
        <CampoMonto
          id="gasto-monto-transferencia"
          etiqueta="Transferencia"
          campo={transferencia}
          error={getFieldError(error, "montoTransferencia")}
        />
      </div>

      {!!error && <ErrorState message={getErrorMessageExcept(error, CAMPOS_GASTO)} />}

      <button type="submit" className="btn-primary min-h-12 w-full text-base font-semibold tabular-nums" aria-busy={guardando} disabled={!completo || guardando}>
        {guardando ? "Guardando…" : total > 0 ? `Registrar gasto · ${money.format(total)}` : "Registrar gasto"}
      </button>
    </form>
  );
}

function CampoMonto({
  id,
  etiqueta,
  campo,
  error
}: {
  id: string;
  etiqueta: string;
  campo: ReturnType<typeof useCurrencyInput>;
  error?: string;
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>{etiqueta}</label>
      <div className="relative">
        <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pos-text/80">$</span>
        <input
          id={id}
          ref={campo.inputRef}
          className="input min-h-12 pl-7 text-lg font-semibold tabular-nums placeholder:font-normal"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={campo.displayValue}
          onChange={campo.handleChange}
          aria-describedby={`${id}-error`}
        />
      </div>
      <FieldError id={`${id}-error`} message={campo.error || error} />
    </div>
  );
}
