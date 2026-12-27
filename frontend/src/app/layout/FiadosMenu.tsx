import { HandCoins, Wallet, X } from "lucide-react";
import { usePanelFlotante } from "./usePanelFlotante";

type Props = {
  onClose: () => void;
  onRegistrarVentaFiada: () => void;
  onPagarDeuda: () => void;
};

/** Menú flotante de fiados de la caja: registrar venta fiada o pagar una deuda. */
export function FiadosMenu({ onClose, onRegistrarVentaFiada, onPagarDeuda }: Props) {
  const ref = usePanelFlotante<HTMLDivElement>(onClose);
  return (
    <div ref={ref} role="dialog" aria-label="Fiados" className="fixed right-4 top-20 z-40 w-[300px] max-w-[95vw] rounded-2xl border border-pos-border bg-pos-card p-4 shadow-pos">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="font-semibold">Fiados</h4>
        <button aria-label="Cerrar menú de fiados" className="btn-ghost p-1" onClick={onClose}>
          <X size={14} />
        </button>
      </div>
      <div className="grid gap-2">
        <button
          className="btn-soft w-full justify-start gap-2 px-3 py-3 text-left"
          onClick={onRegistrarVentaFiada}
        >
          <HandCoins size={18} />
          <div>
            <div className="font-semibold">Registrar venta fiada</div>
            <div className="text-xs text-pos-muted">Crear una venta a crédito</div>
          </div>
        </button>
        <button
          className="btn-soft w-full justify-start gap-2 px-3 py-3 text-left"
          onClick={onPagarDeuda}
        >
          <Wallet size={18} />
          <div>
            <div className="font-semibold">Pagar deuda</div>
            <div className="text-xs text-pos-muted">Registrar abono de cliente</div>
          </div>
        </button>
      </div>
    </div>
  );
}
