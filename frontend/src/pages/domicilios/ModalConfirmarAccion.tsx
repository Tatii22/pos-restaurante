import { ErrorState } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import { money, numeroPedido } from "../../shared/utils";
import type { Venta } from "../../types";

export type AccionDomicilio = "cancelar" | "despachar-fiado";

type Props = {
  venta: Venta;
  accion: AccionDomicilio;
  guardando: boolean;
  error: unknown;
  onNo: () => void;
  onSi: () => void;
};

/** Confirmación antes de cancelar un pedido en proceso o despachar uno que ya es fiado (no se cobra). */
export function ModalConfirmarAccion({ venta, accion, guardando, error, onNo, onSi }: Props) {
  const cancelar = accion === "cancelar";
  const cliente = venta.clienteNombre || "el cliente";
  return (
    <ModalBase
      titulo={cancelar ? `Cancelar pedido #${numeroPedido(venta)}` : `Despachar pedido #${numeroPedido(venta)}`}
      idTitulo="titulo-confirmar-domicilio"
      onClose={guardando ? undefined : onNo}
    >
      <p className="mt-1 break-words text-sm text-pos-text/80">
        {cancelar ? (
          <>El pedido de {cliente} no se entregará y sus productos volverán al inventario.</>
        ) : (
          <>
            Es un pedido fiado: no se cobra ahora. {cliente} quedará debiendo{" "}
            <strong className="tabular-nums text-pos-text">{money.format(venta.total)}</strong>.
          </>
        )}
      </p>
      {!!error && <ErrorState className="mt-3" error={error} />}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-ghost min-h-11" onClick={onNo} disabled={guardando}>
          {cancelar ? "No, conservarlo" : "Volver"}
        </button>
        <button type="button" className={`${cancelar ? "btn-danger" : "btn-primary"} min-h-11`} onClick={onSi} disabled={guardando}>
          {guardando ? "Guardando…" : cancelar ? "Sí, cancelar pedido" : "Despachar fiado"}
        </button>
      </div>
    </ModalBase>
  );
}
