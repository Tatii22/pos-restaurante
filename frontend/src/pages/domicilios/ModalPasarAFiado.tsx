import { FieldError, ErrorState } from "../../shared/EstadosVista";
import type { useCurrencyInput } from "../../shared/hooks";
import { getErrorMessageExcept, getFieldError } from "../../shared/utils";

export type ConfirmacionFiado = {
  ventaId: number;
  clienteId?: number;
  clienteNombre: string;
  clienteTelefono: string;
};

type CurrencyInput = ReturnType<typeof useCurrencyInput>;

type Props = {
  confirmFiado: ConfirmacionFiado;
  fiadoEfectivo: CurrencyInput;
  fiadoTransferencia: CurrencyInput;
  guardando: boolean;
  huboError: boolean;
  error: unknown;
  onCancelar: () => void;
  onConfirmar: () => void;
};

/** Confirma pasar un domicilio en proceso a fiado, con abono opcional. */
export function ModalPasarAFiado({
  confirmFiado,
  fiadoEfectivo,
  fiadoTransferencia,
  guardando,
  huboError,
  error,
  onCancelar,
  onConfirmar,
}: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="card w-full max-w-sm p-5">
        <h3 className="text-lg font-semibold">Confirmar fiado</h3>
        <p className="mt-2 text-sm text-pos-muted">
          Esta seguro de marcar este pedido como fiado{confirmFiado.clienteNombre ? ` para ${confirmFiado.clienteNombre}` : ''}?
          {(fiadoEfectivo.numericValue > 0 || fiadoTransferencia.numericValue > 0) && ' Se registrara un abono.'}
        </p>

        <div className="mt-4 space-y-2">
          <div>
            <label className="label">Abono efectivo (opcional)</label>
            <input
              ref={fiadoEfectivo.inputRef}
              className="input mt-1"
              inputMode="decimal"
              value={fiadoEfectivo.displayValue}
              onChange={fiadoEfectivo.handleChange}
              placeholder="0"
              aria-describedby="fiado-efectivo-error"
            />
            <FieldError id="fiado-efectivo-error" message={fiadoEfectivo.error || getFieldError(error, "pagoEfectivo")} />
          </div>
          <div>
            <label className="label">Abono transferencia (opcional)</label>
            <input
              ref={fiadoTransferencia.inputRef}
              className="input mt-1"
              inputMode="decimal"
              value={fiadoTransferencia.displayValue}
              onChange={fiadoTransferencia.handleChange}
              placeholder="0"
              aria-describedby="fiado-transferencia-error"
            />
            <FieldError
              id="fiado-transferencia-error"
              message={fiadoTransferencia.error || getFieldError(error, "pagoTransferencia")}
            />
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button className="btn-ghost flex-1" onClick={onCancelar} disabled={guardando}>Cancelar</button>
          <button
            className="btn-primary flex-1"
            disabled={guardando}
            onClick={onConfirmar}
          >
            {guardando ? "Guardando…" : "Si, pasar a fiado"}
          </button>
        </div>
        {huboError && (
          <ErrorState className="mt-2" message={getErrorMessageExcept(error, ["pagoEfectivo", "pagoTransferencia"])} />
        )}
      </div>
    </div>
  );
}
