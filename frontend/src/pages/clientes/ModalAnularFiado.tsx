import { useState } from "react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import { getErrorMessageExcept, getFieldError, money, numeroPedido } from "../../shared/utils";
import type { RegistroFiado } from "./cuenta";

type Props = {
  registro: RegistroFiado;
  cliente: string;
  guardando: boolean;
  error: unknown;
  onCancelar: () => void;
  onAnular: (motivo: string) => void;
};

/** Confirma la anulación de una venta fiada o de un abono, diciendo qué cambia. */
export function ModalAnularFiado({ registro, cliente, guardando, error, onCancelar, onAnular }: Props) {
  const [motivo, setMotivo] = useState("");
  const esVenta = registro.tipo === "venta";
  const errorMotivo = getFieldError(error, "motivo");
  const titulo = esVenta ? `Anular pedido fiado #${numeroPedido(registro.venta)}` : `Anular abono de ${money.format(registro.abono.monto)}`;

  return (
    <ModalBase titulo={titulo} idTitulo="titulo-anular-fiado" onClose={guardando ? undefined : onCancelar}>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
        {esVenta ? <EfectoVenta registro={registro} cliente={cliente} /> : <EfectoAbono registro={registro} cliente={cliente} />}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (motivo.trim() && !guardando) onAnular(motivo.trim());
        }}
      >
        <label className="label mt-4" htmlFor="motivo-anular-fiado">
          Motivo
        </label>
        <textarea
          id="motivo-anular-fiado"
          autoFocus
          className="input min-h-[80px]"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder={esVenta ? "Ej.: se fió al cliente equivocado" : "Ej.: el monto quedó mal"}
          maxLength={255}
          aria-invalid={!!errorMotivo}
          aria-describedby="anular-fiado-error"
        />
        <FieldError id="anular-fiado-error" message={errorMotivo} />
        {!!error && <ErrorState className="mt-3" message={getErrorMessageExcept(error, ["motivo"])} />}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={guardando}>
            No anular
          </button>
          <button type="submit" className="btn-danger min-h-11" disabled={!motivo.trim() || guardando}>
            {guardando ? "Anulando…" : esVenta ? "Anular pedido" : "Anular abono"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

function EfectoVenta({ registro, cliente }: { registro: Extract<RegistroFiado, { tipo: "venta" }>; cliente: string }) {
  const { venta } = registro;
  const pagado = Number(venta.pagoEfectivo ?? 0) + Number(venta.pagoTransferencia ?? 0);
  return (
    <>
      <li>
        {cliente} deja de deber <strong className="whitespace-nowrap tabular-nums">{money.format(venta.saldoPendiente ?? 0)}</strong> de este pedido.
      </li>
      <li>Los productos vuelven al inventario.</li>
      {pagado > 0 && (
        <li>
          Devuélvele lo que pagó al fiar: <strong className="whitespace-nowrap tabular-nums">{money.format(pagado)}</strong>. Sale del turno.
        </li>
      )}
    </>
  );
}

function EfectoAbono({ registro, cliente }: { registro: Extract<RegistroFiado, { tipo: "abono" }>; cliente: string }) {
  return (
    <>
      <li>
        {cliente} vuelve a deber <strong className="whitespace-nowrap tabular-nums">{money.format(registro.abono.monto)}</strong>.
      </li>
      <li>{registro.abono.turnoId ? "El dinero se descuenta del turno en que se recibió." : "El dinero se descuenta de lo recaudado."}</li>
    </>
  );
}
