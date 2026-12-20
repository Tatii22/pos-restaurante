import { X } from "lucide-react";

type Props = {
  showSuccessToast: boolean;
  /** Número del pedido recién registrado (el mismo del historial). */
  numeroPedido: string | null;
  setShowSuccessToast: (value: boolean) => void;
  stockWarn: string | null;
  setStockWarn: (value: string | null) => void;
  validationWarns: string[];
  setValidationWarns: (value: string[]) => void;
};

/** Avisos flotantes de la pantalla de ventas: venta exitosa, sin stock y validaciones. */
export function AvisosVenta({
  showSuccessToast,
  numeroPedido,
  setShowSuccessToast,
  stockWarn,
  setStockWarn,
  validationWarns,
  setValidationWarns,
}: Props) {
  return (
    <>
      {showSuccessToast && (
        <div className="fixed right-4 top-20 z-50 flex items-center gap-3 rounded-xl border border-pos-accent/50 bg-pos-accentSoft px-4 py-3 text-sm font-semibold text-pos-forest shadow-pos">
          <span>{numeroPedido ? `Pedido #${numeroPedido} registrado` : "Venta exitosa"}</span>
          <button aria-label="Cerrar aviso" className="ml-auto btn-ghost p-0.5" onClick={() => setShowSuccessToast(false)}>
            <X size={18} />
          </button>
        </div>
      )}

      {stockWarn && (
        <div className="fixed right-4 top-36 z-50 flex items-center gap-3 rounded-xl border border-pos-warning/30 bg-pos-warningSoft px-4 py-3 text-sm font-semibold text-pos-warning shadow-pos">
          <span>{stockWarn}</span>
          <button aria-label="Cerrar aviso" className="ml-auto btn-ghost p-0.5" onClick={() => setStockWarn(null)}>
            <X size={18} />
          </button>
        </div>
      )}

      {validationWarns.length > 0 && (
        <div className="fixed right-4 top-52 z-50 max-w-md rounded-xl border border-pos-warning/30 bg-pos-warningSoft px-4 py-3 text-sm text-pos-warning shadow-pos">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold">No se puede continuar por estas validaciones:</p>
            <button aria-label="Cerrar aviso" className="btn-ghost p-0.5 shrink-0" onClick={() => setValidationWarns([])}>
              <X size={18} />
            </button>
          </div>
          <ul className="mt-1 list-disc pl-5">
            {validationWarns.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
