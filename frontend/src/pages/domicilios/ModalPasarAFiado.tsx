import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { useCurrencyInput } from "../../shared/hooks";
import { ModalBase } from "../../shared/ModalBase";
import { getErrorMessageExcept, getFieldError, money, numeroPedido } from "../../shared/utils";
import type { Venta } from "../../types";

type Props = {
  venta: Venta;
  guardando: boolean;
  error: unknown;
  onCancelar: () => void;
  onConfirmar: (efectivo: number, transferencia: number) => void;
};

/** Pasa un domicilio en proceso a fiado, con abono opcional. El pedido queda despachado. */
export function ModalPasarAFiado({ venta, guardando, error, onCancelar, onConfirmar }: Props) {
  const efectivo = useCurrencyInput("", { maxDigits: 9, allowZero: true });
  const transferencia = useCurrencyInput("", { maxDigits: 9, allowZero: true });
  const abono = efectivo.numericValue + transferencia.numericValue;
  const total = Number(venta.total);
  const vueltos = Math.max(0, abono - total);

  return (
    <ModalBase titulo={`Pasar a fiado el pedido #${numeroPedido(venta)}`} idTitulo="titulo-fiado-domicilio" onClose={guardando ? undefined : onCancelar}>
      <p className="mt-1 break-words text-sm text-pos-text/80">
        El pedido quedará despachado y a la cuenta de {venta.clienteNombre || "este cliente"}. Si te dio una parte, escríbela aquí.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!guardando) onConfirmar(efectivo.numericValue, transferencia.numericValue);
        }}
      >
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="fiado-efectivo">Abono en efectivo</label>
            <input
              id="fiado-efectivo"
              ref={efectivo.inputRef}
              className="input min-h-11 tabular-nums"
              inputMode="numeric"
              autoComplete="off"
              value={efectivo.displayValue}
              onChange={efectivo.handleChange}
              placeholder="0"
              aria-describedby="fiado-efectivo-error"
            />
            <FieldError id="fiado-efectivo-error" message={efectivo.error || getFieldError(error, "pagoEfectivo")} />
          </div>
          <div>
            <label className="label" htmlFor="fiado-transferencia">Abono por transferencia</label>
            <input
              id="fiado-transferencia"
              ref={transferencia.inputRef}
              className="input min-h-11 tabular-nums"
              inputMode="numeric"
              autoComplete="off"
              value={transferencia.displayValue}
              onChange={transferencia.handleChange}
              placeholder="0"
              aria-describedby="fiado-transferencia-error"
            />
            <FieldError id="fiado-transferencia-error" message={transferencia.error || getFieldError(error, "pagoTransferencia")} />
          </div>
        </div>

        <dl className="mt-4 space-y-1 rounded-xl bg-pos-bg p-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt>Total del pedido</dt>
            <dd className="tabular-nums">{money.format(total)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 font-semibold">
            <dt>Queda debiendo</dt>
            <dd className="text-lg tabular-nums text-pos-danger">{money.format(Math.max(0, total - abono))}</dd>
          </div>
          {vueltos > 0 && (
            <div className="flex justify-between gap-4 font-semibold text-pos-info">
              <dt>Vueltos</dt>
              <dd className="tabular-nums">{money.format(vueltos)}</dd>
            </div>
          )}
        </dl>

        {!!error && <ErrorState className="mt-3" message={getErrorMessageExcept(error, ["pagoEfectivo", "pagoTransferencia"])} />}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={guardando}>
            Volver
          </button>
          <button type="submit" className="btn-primary min-h-11" disabled={guardando}>
            {guardando ? "Guardando…" : "Pasar a fiado"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
