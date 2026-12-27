import type { ReactNode } from "react";
import { X } from "lucide-react";
import { money } from "../../shared/utils";

type Props = {
  /** Unidades en el pedido (2 limonadas + 1 bandeja = 3). */
  totalItems: number;
  subtotal: number;
  total: number;
  /** Datos del cliente y líneas del pedido: la zona que hace scroll. */
  children: ReactNode;
  /** Descuento, encima del total. Solo cosas de una línea: el pie le quita alto a los productos. */
  extras?: ReactNode;
  /** Botones de cobro, siempre visibles al pie. */
  acciones: ReactNode;
  /** Error de la venta, al pie junto a los botones. */
  error?: ReactNode;
  /** En la hoja inferior del celular: botón para cerrar. */
  onCerrar?: () => void;
};

/**
 * Resumen del pedido: encabezado fijo, contenido con scroll propio y pie con el
 * total y los botones de cobro siempre visibles (panel lateral u hoja inferior).
 */
export function ResumenPedido({ totalItems, subtotal, total, children, extras, acciones, error, onCerrar }: Props) {
  const hayDescuento = Math.round(subtotal) !== Math.round(total);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-pos-border px-4 py-3">
        <h2 id="titulo-resumen-pedido" className="text-lg font-semibold text-pos-forest">
          Resumen del pedido
        </h2>
        <span className="badge-neutral tabular-nums">
          {totalItems} {totalItems === 1 ? "ítem" : "ítems"}
        </span>
        {onCerrar && (
          <button type="button" className="btn-ghost ml-auto h-11 w-11 p-0" onClick={onCerrar} aria-label="Cerrar resumen del pedido">
            <X size={18} />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>

      <div className="space-y-2 border-t border-pos-border bg-pos-card px-4 py-3">
        {extras}
        {hayDescuento && (
          <div className="flex justify-between text-sm text-pos-text/80">
            <span>Subtotal</span>
            <span className="tabular-nums">{money.format(subtotal)}</span>
          </div>
        )}
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium text-pos-text/80">Total</span>
          <span className="text-3xl font-bold tabular-nums text-pos-forest">{money.format(total)}</span>
        </div>
        <div className="grid gap-2">{acciones}</div>
        {error}
      </div>
    </div>
  );
}
