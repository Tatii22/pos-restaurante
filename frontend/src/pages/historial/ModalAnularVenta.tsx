import { useState } from "react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import type { Venta } from "../../shared/types";
import { getErrorMessageExcept, getFieldError, money, numeroPedido } from "../../shared/utils";

type Props = {
  venta: Venta;
  guardando: boolean;
  error: unknown;
  onCancelar: () => void;
  onAnular: (motivo: string) => void;
};

export function ModalAnularVenta({ venta, guardando, error, onCancelar, onAnular }: Props) {
  const [motivo, setMotivo] = useState("");
  const errorMotivo = getFieldError(error, "motivo");

  return (
    <ModalBase titulo={`Anular venta #${numeroPedido(venta)}`} idTitulo="titulo-anular" onClose={guardando ? undefined : onCancelar}>
      <p className="mt-1 text-sm text-pos-text/80">
        La venta de <strong className="tabular-nums text-pos-text">{money.format(venta.total)}</strong> dejará de sumar en el turno y sus productos
        volverán al inventario.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (motivo.trim() && !guardando) onAnular(motivo.trim());
        }}
      >
        <label className="label mt-4" htmlFor="motivo-anulacion">
          Motivo de anulación
        </label>
        <textarea
          id="motivo-anulacion"
          autoFocus
          className="input min-h-[96px]"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Ej.: el cliente cambió el pedido"
          maxLength={255}
          aria-invalid={!!errorMotivo}
          aria-describedby="anular-motivo-error"
        />
        <FieldError id="anular-motivo-error" message={errorMotivo} />
        {!!error && <ErrorState className="mt-3" message={getErrorMessageExcept(error, ["motivo"])} />}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={guardando}>
            No anular
          </button>
          <button type="submit" className="btn-danger min-h-11" disabled={!motivo.trim() || guardando}>
            {guardando ? "Anulando…" : "Anular venta"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
