export type AccionDomicilio = { id: number; action: "cancelar" | "anular" };

type Props = {
  confirm: AccionDomicilio;
  onNo: () => void;
  onSi: () => void;
};

/** Confirmación antes de cancelar un pedido en proceso o anular una venta despachada. */
export function ModalConfirmarAccion({ confirm, onNo, onSi }: Props) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="card w-full max-w-md p-5">
        <h3 className="text-lg font-semibold">
          {confirm.action === "cancelar" ? "Cancelar pedido" : "Anular venta"}
        </h3>
        <p className="mt-2 text-sm text-pos-muted">
          {confirm.action === "cancelar"
            ? "Se cancelara el pedido y se devolvera el inventario. Esta seguro?"
            : "Se anulara la venta y se devolvera el inventario. Esta seguro?"}
        </p>
        <div className="mt-4 flex gap-2">
          <button className="btn-ghost flex-1" onClick={onNo}>No</button>
          <button
            className="btn-danger flex-1"
            onClick={onSi}
          >
            Si, {confirm.action === "cancelar" ? "cancelar" : "anular"}
          </button>
        </div>
      </div>
    </div>
  );
}
