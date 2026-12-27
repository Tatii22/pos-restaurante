import type { VentaDetalle } from "../../shared/types";
import { money } from "../../shared/utils";

/** Productos de una venta, como en la factura: cantidad, nombre, nota y subtotal. */
export function ProductosVenta({ productos }: { productos: VentaDetalle["detalles"] }) {
  return (
    <section className="text-sm">
      <h3 className="font-semibold">Productos</h3>
      {productos.length === 0 && <p className="mt-1 text-pos-text/80">Esta venta no tiene productos registrados.</p>}
      <ul className="mt-1 divide-y divide-pos-border border-y border-pos-border">
        {productos.map((item, index) => (
          <li key={`${item.productoId || index}-${index}`} className="flex items-start gap-3 py-2">
            <span className="w-8 shrink-0 font-semibold tabular-nums text-pos-forest">{item.cantidad}×</span>
            <div className="min-w-0 flex-1 break-words">
              <p className="font-medium">{item.productoNombre}</p>
              {item.cantidad > 1 && <p className="text-xs tabular-nums text-pos-text/80">{money.format(item.precioUnitario)} c/u</p>}
              {item.observacion?.trim() && <p className="text-xs text-pos-text/80">Nota: {item.observacion}</p>}
            </div>
            <span className="shrink-0 font-semibold tabular-nums">{money.format(item.subtotal)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
